import { useIsFocused, useRouter, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, StyleSheet, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { Easing, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Banner, Button, Chip, IconButton, OfflineBanner } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useLocalDay } from '@/features/dates/use-dates';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { ThemeTintContext } from '@/hooks/theme-context';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type MessageKey } from '@/i18n';

import { OnThisDayCard } from '../../flows/components/on-this-day-card';
import { monthName, yearText } from '../../flows/format';
import type { Memory } from '../../types';
import { useMemories } from '../../use-memories';
import { arrivals } from '../arrivals';
import { nearestAngle, project, viewOf, type Rig, type Size } from '../camera';
import { buildBough, buildForest, buildTree, seasonOf, type Vec } from '../model';
import {
  boughClimb,
  boughRig,
  boughScene,
  forestBounds,
  forestRig,
  photoLeaves,
  sceneOf,
  treeRig,
  type Place,
} from '../scene';
import { useForestSound } from '../use-forest-sound';
import { usePhotos } from '../use-photos';
import { useSky } from '../use-sky';
import { Anchor } from './anchor';
import { ForestCanvas } from './forest-canvas';
import { MemoryStrip } from './memory-strip';

type Where = { place: Place; year: number; month: number };

const MOVE_MS = 900;
const GROW_MS = 1600;
const NONE: ReadonlySet<string> = new Set();

/** The nearest thing to a touch, within reach of a finger. */
function nearest<T>(
  things: readonly { at: Vec; reach: number; thing: T }[],
  rig: Rig,
  size: Size,
  x: number,
  y: number,
): T | null {
  const view = viewOf(rig, size);
  let best: T | null = null;
  let closest = 1;
  for (const { at, reach, thing } of things) {
    const point = project(view, at);
    if (!point) continue;
    const far = Math.hypot(point.x - x, point.y - y) / Math.max(30, reach * point.k);
    if (far < closest) [best, closest] = [thing, far];
  }
  return best;
}

/** MA3-322 (V6-2): the Room's memories as a forest: a tree for every year (docs/FOREST_PLAN.md). */
export function ForestScreen({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const theme = useTheme();
  const sky = useSky();
  // What is written straight on the picture follows the sky, not the phone's theme.
  const onSky = sky.lightText ? Colors.dark : Colors.light;
  const skyInk = useMemo(() => ({ text: onSky.text, textSecondary: onSky.text }), [onSky.text]);
  const insets = useSafeAreaInsets();
  const { t, formatNumber } = useTranslation();
  const today = useLocalDay();
  const focused = useIsFocused();
  const reduced = useReducedMotion();
  const { partnerId, alone } = useCoupleRoom(spaceId);
  const { memories, loading, error, reload } = useMemories(spaceId);
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const [where, setWhere] = useState<Where>(() => ({
    place: 'tree',
    year: Number(today.slice(0, 4)),
    month: Number(today.slice(5, 7)),
  }));
  const rig = useSharedValue<Rig>([0, 4, 0, 0, 18, 2]);
  // 1 but for the moment a new memory comes into leaf.
  const grow = useSharedValue(1);
  const [fresh, setFresh] = useState(NONE);
  const known = useRef<ReadonlySet<string> | null>(null);
  const sound = useForestSound({ night: sky.night, active: focused });

  const forest = useMemo(() => buildForest(memories, today), [memories, today]);
  // A removed memory can take its year's tree with it.
  const index = Math.max(
    0,
    forest.findIndex((tree) => tree.year === where.year),
  );
  const year = forest[index].year;
  const tree = useMemo(
    () => buildTree(year, memories, today, forest[index].at),
    [year, memories, today, forest, index],
  );
  const bough = useMemo(
    () => buildBough(year, where.month, memories, today),
    [year, where.month, memories, today],
  );
  const scene = useMemo(() => {
    if (where.place === 'month') return boughScene(bough, today, fresh);
    // The tree being looked at has all its blossom; the others stay light.
    const trees = where.place === 'tree' ? forest.map((f) => (f.year === year ? tree : f)) : forest;
    return sceneOf(trees, today, fresh);
  }, [where.place, bough, forest, tree, year, today, fresh]);
  const photos = usePhotos(
    where.place === 'month' ? photoLeaves(bough).map((l) => l.memory.photoUri!) : [],
  );
  const limits = useMemo(
    () => ({
      walk: forestBounds(forest),
      orbit: [9, 34] as [number, number],
      climb: boughClimb(bough),
    }),
    [forest, bough],
  );

  /** Walks the eye to a view. */
  function go(next: Where, angle?: number) {
    const found = forest.findIndex((f) => f.year === next.year);
    const at = Math.max(0, found);
    const target = buildTree(next.year, memories, today, forest[at].at, 0);
    const from = rig.get();
    let to: Rig;
    if (next.place === 'forest') to = forestRig(forest);
    else if (next.place === 'tree') to = treeRig(target, angle ?? 0);
    else to = boughRig(buildBough(next.year, next.month, memories, today));
    to[3] = nearestAngle(from[3], to[3]);
    // A bough stands apart from the forest, so the eye walks up to it from a little way off.
    if (next.place === 'month' || where.place === 'month') {
      rig.set([to[0], to[1], to[2], to[3] - 0.35, to[4] * 1.35, to[5]]);
    }
    setWhere(next);
    rig.set(
      reduced ? to : withTiming(to, { duration: MOVE_MS, easing: Easing.inOut(Easing.cubic) }),
    );
  }

  // The first look: this year's tree, facing this month's branch.
  const ready = size.width > 0;
  useEffect(() => {
    if (!ready) return;
    const month = Number(today.slice(5, 7));
    rig.set(treeRig(tree, tree.branches[month - 1].angle));
    // Once, and again when the memories arrive; after that the finger and the buttons move the eye.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, loading]);

  // A memory that was not here before: walk to its branch and let it grow there. It waits until
  // this screen is in front, so it is not missed behind the screen that added it.
  const { rustle } = sound;
  useEffect(() => {
    if (loading || !focused || !ready) return;
    const added = arrivals(known.current, memories);
    known.current = new Set(memories.map((m) => m.id));
    if (added.length === 0 || reduced) return;
    const [y, month] = added[0].day.split('-').map(Number);
    setFresh(new Set(added.map((m) => m.id)));
    grow.set(0);
    grow.set(withDelay(MOVE_MS, withTiming(1, { duration: GROW_MS })));
    go({ place: 'tree', year: y, month }, ((month - 1) / 12) * Math.PI * 2);
    setTimeout(rustle, MOVE_MS);
    // Only a change in the memories, or coming back to the screen, can bring a new one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [memories, loading, focused, ready]);

  const home = where.place !== 'tree';
  useEffect(() => {
    if (!home || !focused) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      go({ ...where, place: 'tree' }, tree.branches[where.month - 1].angle);
      return true;
    });
    return () => subscription.remove();
  });

  const open = (place: string) => router.push(`/spaces/${spaceId}/${place}` as Href);
  const openMemory = (memory: Memory) => open(`room-memory?memoryId=${memory.id}`);
  const openMonth = (month: number) => go({ place: 'month', year, month });
  const openYear = (value: number) => go({ place: 'tree', year: value, month: where.month });

  function tapped(x: number, y: number) {
    const now = rig.get();
    if (where.place === 'forest') {
      const found = nearest(
        forest.map((f) => ({ at: { ...f.at, y: 4 }, reach: 4.5, thing: f.year })),
        now,
        size,
        x,
        y,
      );
      if (found !== null) openYear(found);
      return;
    }
    const leaves = where.place === 'month' ? bough.leaves : tree.leaves;
    const leaf = nearest(
      leaves.map((l) => ({ at: l, reach: 0.5, thing: l.memory })),
      now,
      size,
      x,
      y,
    );
    if (leaf) return openMemory(leaf);
    if (where.place === 'month') return;
    const month = nearest(
      tree.branches.map((b) => ({ at: b.middle, reach: 1.6, thing: b.month })),
      now,
      size,
      x,
      y,
    );
    if (month !== null) openMonth(month);
  }

  const inMonth = bough.leaves.map((l) => l.memory).reverse();
  const count = where.place === 'forest' ? memories.length : tree.count;
  const title =
    where.place === 'forest'
      ? t('memories.forest.title')
      : where.place === 'tree'
        ? t('memories.forest.year', { year: yearText(year) })
        : `${monthName(where.month)} ${yearText(year)}`;
  const shown = where.place === 'month' ? inMonth.length : count;
  const subtitle = shown ? t('memories.tree.count', { count: shown }) : t('memories.tree.empty');
  const hint = t(`memories.forest.hint.${where.place}` as MessageKey);
  const months = tree.branches.filter((b) => b.count > 0 || b.month === Number(today.slice(5, 7)));

  return (
    <View
      style={[styles.screen, { backgroundColor: theme.background }]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setSize({ width, height });
      }}
    >
      {ready ? (
        <>
          <ForestCanvas
            size={size}
            rig={rig}
            place={where.place}
            limits={limits}
            scene={scene}
            photos={photos}
            sky={sky}
            still={reduced || !focused}
            grow={grow}
            season={seasonOf(where.place === 'month' ? where.month : Number(today.slice(5, 7)))}
            onTap={tapped}
            label={`${title}. ${subtitle}. ${hint}`}
          />
          {where.place === 'forest'
            ? forest.map((f) => (
                <Anchor key={f.year} rig={rig} size={size} at={{ ...f.at, y: 0.4 }}>
                  <Chip label={yearText(f.year)} selected onPress={() => openYear(f.year)} />
                </Anchor>
              ))
            : null}
          {where.place === 'tree'
            ? tree.branches.map((branch) =>
                branch.count > 0 ||
                `${year}-${String(branch.month).padStart(2, '0')}` === today.slice(0, 7) ? (
                  <Anchor key={branch.month} rig={rig} size={size} at={branch.tip}>
                    <Chip
                      label={
                        branch.count
                          ? `${monthName(branch.month)} · ${formatNumber(branch.count)}`
                          : monthName(branch.month)
                      }
                      selected={
                        `${year}-${String(branch.month).padStart(2, '0')}` === today.slice(0, 7)
                      }
                      onPress={() => openMonth(branch.month)}
                    />
                  </Anchor>
                ) : null,
              )
            : null}
          {where.place === 'month'
            ? bough.days.map((d) => (
                <Anchor key={d.day} rig={rig} size={size} at={d.at}>
                  <View
                    pointerEvents="none"
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    style={[styles.day, { backgroundColor: theme.surface }]}
                  >
                    <AppText variant="caption">{formatNumber(d.day)}</AppText>
                  </View>
                </Anchor>
              ))
            : null}
        </>
      ) : null}

      {focused ? <StatusBar style={sky.lightText ? 'light' : 'dark'} /> : null}
      <ThemeTintContext.Provider value={skyInk}>
        <View
          pointerEvents="box-none"
          style={[styles.top, { paddingTop: insets.top + Spacing.two }]}
        >
          <IconButton
            icon="arrow-left"
            size={24}
            accessibilityLabel={t('common.back')}
            onPress={() => (home ? openYear(year) : router.back())}
          />
          <View pointerEvents="none" style={styles.titles}>
            <AppText variant="heading" accessibilityRole="header">
              {title}
            </AppText>
            <AppText variant="caption" color="textSecondary">
              {subtitle}
            </AppText>
            <AppText variant="caption" color="textSecondary">
              {hint}
            </AppText>
          </View>
          <IconButton
            icon={sound.muted ? 'volume-off' : 'volume-high'}
            size={24}
            accessibilityLabel={t(
              sound.muted ? 'memories.forest.soundOn' : 'memories.forest.soundOff',
            )}
            onPress={sound.toggle}
          />
        </View>
      </ThemeTintContext.Provider>

      <View
        pointerEvents="box-none"
        style={[styles.bottom, { paddingBottom: insets.bottom + Spacing.two }]}
      >
        <View style={styles.pad}>
          <OfflineBanner />
          {error ? (
            <>
              <Banner tone="error" message={error} />
              <Button title={t('common.retry')} variant="secondary" onPress={reload} />
            </>
          ) : null}
          {loading && memories.length === 0 ? <ActivityIndicator color={theme.couple} /> : null}
          {where.place === 'tree' ? <OnThisDayCard spaceId={spaceId} memories={memories} /> : null}
          {alone ? (
            <AppText style={[styles.centred, styles.onLand]}>
              {t('memories.tree.needPartner')}
            </AppText>
          ) : null}
        </View>
        {where.place === 'month' ? (
          inMonth.length ? (
            <MemoryStrip memories={inMonth} onOpen={openMemory} />
          ) : (
            <AppText style={[styles.centred, styles.onLand]}>
              {t('memories.forest.emptyMonth')}
            </AppText>
          )
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
          >
            {where.place === 'forest'
              ? forest.map((f) => (
                  <Chip key={f.year} label={yearText(f.year)} onPress={() => openYear(f.year)} />
                ))
              : months.map((b) => (
                  <Chip
                    key={b.month}
                    label={monthName(b.month)}
                    onPress={() => openMonth(b.month)}
                  />
                ))}
          </ScrollView>
        )}
        <View style={[styles.row, styles.pad]}>
          {where.place === 'forest' ? null : (
            <Button
              title={where.place === 'tree' ? t('memories.forest.forest') : yearText(year)}
              icon={where.place === 'tree' ? 'pine-tree' : 'tree'}
              variant="secondary"
              style={styles.grow}
              onPress={() =>
                go(
                  { ...where, place: where.place === 'tree' ? 'forest' : 'tree' },
                  tree.branches[where.month - 1].angle,
                )
              }
            />
          )}
          <IconButton
            icon="timeline-text-outline"
            size={24}
            accessibilityLabel={t('memories.tree.timeline')}
            onPress={() => open('room-timeline')}
          />
          {partnerId ? (
            <>
              <IconButton
                icon="email-heart-outline"
                size={24}
                accessibilityLabel={t('memories.tree.writeLetter')}
                onPress={() => open('room-memories-add?kind=letter')}
              />
              <Button
                title={t('memories.tree.add')}
                icon="plus"
                style={styles.grow}
                onPress={() => open('room-memories-add')}
              />
            </>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden' },
  top: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: Spacing.two,
  },
  titles: { flex: 1, alignItems: 'center' },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, gap: Spacing.two },
  pad: { paddingHorizontal: Spacing.three, gap: Spacing.two },
  chips: { gap: Spacing.two, paddingHorizontal: Spacing.three },
  row: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
  centred: { textAlign: 'center' },
  // The land is darker than the sky at every hour: light words with a shadow read on it.
  onLand: {
    color: Colors.dark.text,
    textShadowColor: 'rgba(0,0,0,0.7)',
    textShadowRadius: 4,
  },
  day: { paddingHorizontal: Spacing.two, borderRadius: 999 },
});
