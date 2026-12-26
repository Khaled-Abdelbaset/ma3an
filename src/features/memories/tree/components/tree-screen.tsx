import { useIsFocused, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { AppText, Banner, Button, Icon, IconButton, OfflineBanner, ScreenHeader } from '@/components/ui';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useLocalDay } from '@/features/dates/use-dates';
import { NightSky } from '@/features/room/board/components/night-sky';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { OnThisDayCard } from '../../flows/components/on-this-day-card';
import { useMemories } from '../../use-memories';
import { SCENE, SLOTS } from '../layout';
import { growth, hangingPages, isResting, type Growth } from '../logic';
import { TreeScene } from './tree-scene';

/** Night for the dark theme, dawn for the light one. Top, middle, bottom. */
const SKY = {
  dark: ['#140c1f', '#2c1731', '#130a14'],
  light: ['#fdf6f1', '#f9e1e4', '#f8eee8'],
} as const;

function Sky({ dark }: { dark: boolean }) {
  const [top, middle, bottom] = SKY[dark ? 'dark' : 'light'];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={top} />
            <Stop offset="0.55" stopColor={middle} />
            <Stop offset="1" stopColor={bottom} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#sky)" />
      </Svg>
      {dark ? <NightSky /> : null}
    </View>
  );
}

/** The stage, how many memories, and how far the next stage is. */
function GrowthCard({ state, count, resting }: { state: Growth; count: number; resting: boolean }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const stage = t(`memories.tree.stage.${state.stage}`);
  return (
    <View style={[styles.growth, { backgroundColor: theme.surface }]}>
      <View style={[styles.badge, { backgroundColor: theme.coupleSoft }]}>
        <Icon name={state.stage === 'seed' ? 'seed' : 'heart'} size={24} color="couple" />
      </View>
      <View style={styles.growthText}>
        <AppText variant="caption" color="textSecondary">
          {resting ? `${stage} · ${t('memories.tree.resting')}` : stage}
        </AppText>
        <AppText variant="heading">
          {count === 0 ? t('memories.tree.empty') : t('memories.tree.count', { count })}
        </AppText>
      </View>
      {state.next && state.next !== 'seed' && count > 0 ? (
        <View style={styles.next}>
          <AppText variant="caption" color="textSecondary">
            {t(`memories.tree.left.${state.next}`, { count: state.left })}
          </AppText>
          <View style={[styles.track, { backgroundColor: theme.coupleSoft }]}>
            <View
              style={[
                styles.filled,
                { backgroundColor: theme.couple, width: `${state.progress * 100}%` },
              ]}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** MA3-322: the Memory Tree of a Room (docs/MEMORIES.md). */
export function TreeScreen({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const today = useLocalDay();
  const focused = useIsFocused();
  const reduced = useReducedMotion();
  const { partnerId, alone } = useCoupleRoom(spaceId);
  const { memories, loading, error, reload } = useMemories(spaceId);
  const [area, setArea] = useState({ width: 0, height: 0 });
  // Read once per visit: resting is a matter of weeks.
  const [openedAt] = useState(() => Date.now());

  const open = (place: string) => router.push(`/spaces/${spaceId}/${place}` as Href);

  const state = growth(memories.length);
  const pages = hangingPages(memories, SLOTS[state.stage].length, today);
  const [turned, setTurned] = useState(0);
  // A removed memory can take the last page with it.
  const page = Math.min(turned, Math.max(pages.length - 1, 0));
  const shown = pages[page] ?? [];
  // The picture takes what room is left, whole.
  const width = Math.min(area.width, (area.height * SCENE.width) / SCENE.height);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <Sky dark={dark} />
      <View style={styles.column}>
        <View style={styles.pad}>
          <ScreenHeader title={t('memories.tree.title')} onBack={() => router.back()} />
        </View>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.three }]}
        >
          <OfflineBanner />
          {error ? (
            <>
              <Banner tone="error" message={error} />
              <Button title={t('common.retry')} variant="secondary" onPress={reload} />
            </>
          ) : null}
          <GrowthCard
            state={state}
            count={memories.length}
            resting={isResting(memories, openedAt)}
          />
          <View
            style={styles.area}
            onLayout={(e) => {
              const { width: w, height } = e.nativeEvent.layout;
              setArea({ width: w, height });
            }}
          >
            {width > 0 ? (
              <TreeScene
                stage={state.stage}
                memories={shown}
                today={today}
                width={width}
                dark={dark}
                still={reduced || !focused}
                onOpen={(memory) => open(`room-memory?memoryId=${memory.id}`)}
              />
            ) : null}
            {loading && memories.length === 0 ? (
              <ActivityIndicator style={styles.spinner} color={theme.couple} />
            ) : null}
          </View>
          {pages.length > 1 ? (
            <View style={styles.pager}>
              <IconButton
                icon="chevron-left"
                size={28}
                accessibilityLabel={t('memories.tree.newer')}
                disabled={page === 0}
                onPress={() => setTurned(page - 1)}
              />
              <AppText color="textSecondary" accessibilityLiveRegion="polite">
                {t('memories.tree.page', { page: page + 1, pages: pages.length })}
              </AppText>
              <IconButton
                icon="chevron-right"
                size={28}
                accessibilityLabel={t('memories.tree.older')}
                disabled={page === pages.length - 1}
                onPress={() => setTurned(page + 1)}
              />
            </View>
          ) : null}
          <OnThisDayCard spaceId={spaceId} memories={memories} />
          {alone ? (
            <AppText color="textSecondary" style={styles.centred}>
              {t('memories.tree.needPartner')}
            </AppText>
          ) : null}
          {partnerId ? (
            <Button
              title={t('memories.tree.add')}
              icon="plus"
              size="lg"
              fullWidth
              onPress={() => open('room-memories-add')}
            />
          ) : null}
          <View style={styles.row}>
            <Button
              title={t('memories.tree.timeline')}
              icon="timeline-text-outline"
              variant="secondary"
              style={styles.half}
              onPress={() => open('room-timeline')}
            />
            {partnerId ? (
              <Button
                title={t('memories.tree.writeLetter')}
                icon="email-heart-outline"
                variant="secondary"
                style={styles.half}
                onPress={() => open('room-memories-add?kind=letter')}
              />
            ) : null}
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  column: { flex: 1, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  pad: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  content: { flexGrow: 1, paddingHorizontal: Spacing.three, gap: Spacing.snug },
  growth: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.snug,
    padding: Spacing.snug,
    borderRadius: Radius.pill,
  },
  badge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  growthText: { flex: 1 },
  next: { alignItems: 'flex-end', gap: Spacing.one, maxWidth: '40%', paddingEnd: Spacing.two },
  track: { width: 84, height: 6, borderRadius: 3, overflow: 'hidden' },
  filled: { height: 6, borderRadius: 3 },
  // It gives way on a short phone, but the tree never gets smaller than this: the page scrolls.
  area: { flex: 1, minHeight: 320, alignItems: 'center', justifyContent: 'flex-end' },
  spinner: { position: 'absolute', top: Spacing.four },
  centred: { textAlign: 'center' },
  pager: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
  },
  row: { flexDirection: 'row', gap: Spacing.two },
  half: { flex: 1 },
});
