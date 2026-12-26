import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Banner, Button, Dialog, Icon, ScreenHeader } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useLocalDay } from '@/features/dates/use-dates';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { Envelope } from '@/features/secret/components/envelope';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { easingFor, useMotion } from '@/lib/motion';

import type { Memory } from '../../types';
import { useMemories } from '../../use-memories';
import { KIND_ICON, clockText, longDay } from '../format';
import { daysUntil, letterState, type LetterState } from '../logic';
import { Missing } from './missing';
import { INK, Paper, Photo, Rope } from './paper';

/** A photo or note card on its rope. */
function Keepsake({ memory }: { memory: Memory }) {
  const { t } = useTranslation();
  const today = useLocalDay();
  return (
    <View>
      <Rope length={48} />
      <Paper tilt={-1.5} style={styles.card}>
        {memory.photoUri ? (
          <Photo uri={memory.photoUri} label={memory.title ?? t('memories.flow.photo.label')} />
        ) : null}
        <View style={styles.caption}>
          <Icon name={KIND_ICON[memory.kind]} size={28} color={INK.rose} />
          <AppText variant="title" accessibilityRole="header" style={styles.title}>
            {memory.title}
          </AppText>
          <AppText variant="caption" style={{ color: INK.soft }}>
            {longDay(memory.day)}
            {memory.time ? ` · ${clockText(memory.time)}` : ''}
          </AppText>
          {memory.day > today ? (
            <AppText variant="label" style={{ color: INK.rose }}>
              {t('memories.flow.plan', { count: daysUntil(memory.day, today) })}
            </AppText>
          ) : null}
          {memory.note ? (
            <AppText selectable style={styles.note}>
              {memory.note}
            </AppText>
          ) : null}
        </View>
      </Paper>
    </View>
  );
}

/** An envelope that waits, or unfolds into its letter at a tap. */
function Letter({
  memory,
  state,
  partnerName,
}: {
  memory: Memory;
  state: LetterState;
  partnerName: string;
}) {
  const { t } = useTranslation();
  const today = useLocalDay();
  const { reduced, duration } = useMotion();
  const [open, setOpen] = useState(false);
  const [unfold] = useState(() => new Animated.Value(0));
  const left = daysUntil(memory.day, today);

  useEffect(() => {
    if (!open) return;
    const animation = Animated.timing(unfold, {
      toValue: 1,
      duration: duration(600),
      easing: easingFor('standard'),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [open, unfold, duration]);

  if (open) {
    return (
      <Animated.View
        style={{
          opacity: unfold,
          transformOrigin: 'top',
          transform: reduced
            ? []
            : [{ scaleY: unfold.interpolate({ inputRange: [0, 1], outputRange: [0.15, 1] }) }],
        }}
      >
        <Paper tilt={-0.5} style={styles.sheet}>
          <Icon name="heart" size={24} color={INK.rose} />
          <AppText variant="title" accessibilityRole="header" style={styles.title}>
            {memory.title}
          </AppText>
          <AppText selectable style={styles.note}>
            {memory.note}
          </AppText>
          <AppText variant="caption" style={{ color: INK.soft }}>
            {memory.mine
              ? t('memories.flow.letter.fromYou')
              : t('memories.flow.letter.from', { name: partnerName })}
            {' · '}
            {longDay(memory.day)}
          </AppText>
        </Paper>
      </Animated.View>
    );
  }

  const heading =
    state === 'locked'
      ? t('memories.flow.letter.lockedTitle', { name: partnerName })
      : state === 'waiting'
        ? t('memories.flow.letter.waitingTitle', { name: partnerName })
        : memory.mine
          ? (memory.title ?? '')
          : t('memories.flow.letter.readyTitle', { name: partnerName });
  const envelope = <Envelope width={260} />;

  return (
    <View style={styles.sealed}>
      <Rope length={48} />
      {state === 'locked' ? (
        envelope
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('memories.flow.letter.open')}
          onPress={() => setOpen(true)}
        >
          {envelope}
        </Pressable>
      )}
      <AppText variant="heading" accessibilityRole="header" style={styles.center}>
        {heading}
      </AppText>
      <AppText color="textSecondary" style={styles.center}>
        {t('memories.flow.letter.opensOn', { day: longDay(memory.day) })}
      </AppText>
      {state !== 'ready' && left > 0 ? (
        <AppText variant="bodyStrong" color="coupleText" style={styles.center}>
          {t('memories.flow.letter.daysLeft', { count: left })}
        </AppText>
      ) : null}
      {state === 'locked' ? null : (
        <Button
          title={t(state === 'waiting' ? 'memories.flow.letter.peek' : 'memories.flow.letter.open')}
          icon="email-open-outline"
          size="lg"
          onPress={() => setOpen(true)}
        />
      )}
    </View>
  );
}

/** One memory or letter, with edit and delete for whoever made it. */
export function MemoryScreen({ spaceId, memoryId }: { spaceId: string; memoryId?: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const { t } = useTranslation();
  const today = useLocalDay();
  const { partnerName } = useCoupleRoom(spaceId);
  const data = useMemories(spaceId);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const memory = data.memories.find((m) => m.id === memoryId);

  // The phone says the day has come but the server still withholds it: ask once more.
  const due = !!memory?.locked && memory.day <= today;
  const { reload } = data;
  useEffect(() => {
    if (due) reload();
    // `reload` may be a new function each render; only becoming due should ask again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [due]);

  if (!memory) {
    // While deleting, the memory leaves the list before this screen closes.
    return <Missing loading={data.loading || busy} error={data.error} onRetry={data.reload} />;
  }

  async function remove(id: string) {
    setConfirm(false);
    setBusy(true);
    setFailed(false);
    if (await data.remove(id)) return router.back();
    setBusy(false);
    setFailed(true);
  }

  const letter = memory.kind === 'letter';

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
      ]}
    >
      <ScreenHeader title={t(`memories.flow.kind.${memory.kind}`)} onBack={() => router.back()} />
      {letter ? (
        <Letter
          key={memory.id}
          memory={memory}
          state={letterState(memory, today)}
          partnerName={partnerName}
        />
      ) : (
        <Keepsake memory={memory} />
      )}

      {failed ? (
        <Banner tone="error" message={data.error ?? t('memories.flow.deleteFailed')} />
      ) : null}

      {memory.mine ? (
        <View style={styles.actions}>
          <Button
            title={t('common.edit')}
            icon="pencil-outline"
            variant="secondary"
            onPress={() =>
              router.push(`/spaces/${spaceId}/room-memories-add?memoryId=${memory.id}` as Href)
            }
          />
          <Button
            title={t('common.delete')}
            icon="trash-can-outline"
            variant="dangerText"
            loading={busy}
            onPress={() => setConfirm(true)}
          />
        </View>
      ) : null}

      <Dialog
        visible={confirm}
        title={t(letter ? 'memories.flow.delete.letter' : 'memories.flow.delete.memory')}
        message={t('memories.flow.delete.message')}
        onDismiss={() => setConfirm(false)}
        actions={[
          { label: t('common.delete'), variant: 'danger', onPress: () => void remove(memory.id) },
          { label: t('common.cancel'), variant: 'ghost', onPress: () => setConfirm(false) },
        ]}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.four, gap: Spacing.four },
  card: { gap: Spacing.snug },
  caption: { alignItems: 'center', gap: Spacing.one, paddingVertical: Spacing.two },
  title: { color: INK.ink, textAlign: 'center' },
  note: { color: INK.ink, alignSelf: 'stretch', paddingTop: Spacing.two },
  sheet: { alignItems: 'center', gap: Spacing.snug, padding: Spacing.four, minHeight: 320 },
  sealed: { alignItems: 'center', gap: Spacing.snug },
  center: { textAlign: 'center' },
  actions: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.three },
});
