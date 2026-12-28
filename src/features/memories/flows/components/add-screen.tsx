import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  Banner,
  Button,
  Chip,
  Dialog,
  Entrance,
  Icon,
  KeyboardScreen,
  WarmButton,
  WarmScreen,
  WarmTitle,
} from '@/components/ui';
import { DateTimeSheet } from '@/components/ui/date-time-sheet';
import { Radius, Spacing, hitSlopFor } from '@/constants/theme';
import { useLocalDay } from '@/features/dates/use-dates';
import { pickPhoto, takePhoto } from '@/features/room/media/pick-photo';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { Envelope } from '@/features/secret/components/envelope';
import { useTranslation } from '@/i18n';

import type { Memory, MemoryKind } from '../../types';
import { useMemories } from '../../use-memories';
import { KIND_ICON, clockText, longDay } from '../format';
import {
  ALL_KINDS,
  FIRST_DAY,
  KEEPSAKE_KINDS,
  LAST_DAY,
  LETTER_MAX,
  NOTE_MAX,
  TITLE_MAX,
  daysUntil,
  draftOf,
  draftProblem,
  firstOpeningDay,
  newMemoryOf,
  shiftDay,
  type Draft,
  type Problem,
} from '../logic';
import { Missing } from './missing';
import { INK, Paper, PaperInput, Photo, Rope } from './paper';

const KIND_SIZE = 40;

type Data = ReturnType<typeof useMemories>;

/** V10-20: one card, filled in the order it is read once saved (see memory-screen). */
function Editor({
  data,
  existing,
  startKind,
}: {
  data: Data;
  existing?: Memory;
  startKind: MemoryKind;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const today = useLocalDay();

  const [draft, setDraft] = useState<Draft>(() => draftOf(existing, startKind, today));
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const [dating, setDating] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [problem, setProblem] = useState<Problem | 'photo' | 'camera' | 'save' | null>(null);

  const letter = draft.kind === 'letter';
  const savedDay = existing?.day ?? null;
  // A saved letter stays a letter, and a keepsake never becomes one.
  const kinds: readonly MemoryKind[] = !existing
    ? ALL_KINDS
    : existing.kind === 'letter'
      ? []
      : KEEPSAKE_KINDS;

  const change = (next: Partial<Draft>) => {
    setDraft((current) => ({ ...current, ...next }));
    setDirty(true);
    setProblem(null);
  };

  // One card holds everything written, so one back press must not throw it away unasked.
  function back() {
    if (dirty) setLeaving(true);
    else router.back();
  }

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!dirty) return false;
      setLeaving(true);
      return true;
    });
    return () => subscription.remove();
  }, [dirty]);

  function chooseKind(kind: MemoryKind) {
    if (kind === draft.kind) return;
    // A letter's day is the day it opens, so "today" is not carried over to it.
    const day = kind === 'letter' ? null : (draft.day ?? today);
    setDraft((current) => ({ ...current, kind, day }));
    setProblem(null);
  }

  async function choosePhoto(from: () => ReturnType<typeof pickPhoto>) {
    setProblem(null);
    setPicking(true);
    try {
      const photo = await from();
      if (photo) {
        const { uri, width, height } = photo;
        change({ photo: { uri, width, height }, removePhoto: false });
      }
    } catch (error) {
      setProblem(error instanceof Error && error.message === 'camera_denied' ? 'camera' : 'photo');
    } finally {
      setPicking(false);
    }
  }

  async function save() {
    const wrong = draftProblem(draft, today, savedDay);
    if (wrong || !draft.day) return setProblem(wrong ?? 'day');
    setBusy(true);
    setProblem(null);
    const input = newMemoryOf({ ...draft, day: draft.day });
    const saved = existing ? await data.update(existing.id, input) : await data.add(input);
    if (saved) return router.back();
    setBusy(false);
    setProblem('save');
  }

  const savedPhoto = draft.removePhoto ? null : (existing?.photoUri ?? null);
  const photoUri = draft.photo?.uri ?? savedPhoto;
  const message =
    problem === 'save'
      ? (data.error ?? t('memories.flow.saveFailed'))
      : problem
        ? t(`memories.flow.problem.${problem}`)
        : null;
  const clock = !letter && draft.time ? ` · ${clockText(draft.time)}` : '';
  const dayLabel = draft.day
    ? `${longDay(draft.day)}${clock}`
    : t(letter ? 'memories.flow.day.opening' : 'memories.flow.day.pick');
  const opening = firstOpeningDay(today);
  const shortcuts = [
    { label: t('memories.flow.day.tomorrow'), day: opening },
    { label: t('memories.flow.day.month'), day: shiftDay(today, { months: 1 }) },
    { label: t('memories.flow.day.year'), day: shiftDay(today, { months: 12 }) },
  ];

  const kindRow = kinds.length ? (
    <View style={styles.kinds}>
      <View style={styles.kindIcons}>
        {kinds.map((kind) => (
          <Pressable
            key={kind}
            accessibilityRole="button"
            accessibilityLabel={t(`memories.flow.kind.${kind}`)}
            accessibilityState={{ selected: draft.kind === kind }}
            hitSlop={hitSlopFor(KIND_SIZE)}
            onPress={() => chooseKind(kind)}
            style={[styles.kind, draft.kind === kind && styles.kindPicked]}
          >
            <Icon
              name={KIND_ICON[kind]}
              size={22}
              color={draft.kind === kind ? INK.paper : INK.rose}
            />
          </Pressable>
        ))}
      </View>
      <AppText variant="caption" style={styles.soft}>
        {t(`memories.flow.kind.${draft.kind}`)}
      </AppText>
    </View>
  ) : (
    <Icon name="heart" size={24} color={INK.rose} />
  );

  const titleInput = (
    <PaperInput
      value={draft.title}
      onChangeText={(title) => change({ title })}
      maxLength={TITLE_MAX}
      placeholder={t(letter ? 'memories.flow.title.letter' : `memories.flow.title.${draft.kind}`)}
      accessibilityLabel={t('memories.flow.title.label')}
      returnKeyType="done"
      style={styles.stretch}
    />
  );

  const dayLine = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={dayLabel}
      onPress={() => setDating(true)}
      style={styles.day}
    >
      <Icon name="calendar-heart" size={20} color={INK.rose} />
      <AppText variant="bodyStrong" style={styles.ink}>
        {dayLabel}
      </AppText>
    </Pressable>
  );

  return (
    <WarmScreen>
      <KeyboardScreen
        style={styles.clear}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
        ]}
      >
        <WarmTitle
          title={t(existing ? 'memories.flow.editTitle' : 'memories.flow.addTitle')}
          onBack={back}
        />

        <Entrance>
          <Rope />
          <Paper style={styles.card}>
            {letter ? (
              <>
                {kindRow}
                <View style={styles.envelope}>
                  <Envelope width={120} />
                </View>
                {titleInput}
                <PaperInput
                  multiline
                  value={draft.note}
                  onChangeText={(note) => change({ note })}
                  maxLength={LETTER_MAX}
                  placeholder={t('memories.flow.letter.placeholder')}
                  accessibilityLabel={t('memories.flow.letter.label')}
                  style={[styles.stretch, styles.letterInput]}
                />
                {dayLine}
                <View style={styles.shortcuts}>
                  {shortcuts.map((shortcut) => (
                    <Chip
                      key={shortcut.day}
                      label={shortcut.label}
                      selected={draft.day === shortcut.day}
                      onPress={() => change({ day: shortcut.day })}
                    />
                  ))}
                </View>
                <AppText variant="caption" style={[styles.soft, styles.center]}>
                  {t('memories.flow.day.letterHint')}
                </AppText>
              </>
            ) : (
              <>
                {photoUri ? (
                  <View style={styles.stretch}>
                    <Photo uri={photoUri} label={t('memories.flow.photo.label')} />
                  </View>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('memories.flow.photo.gallery')}
                    onPress={() => void choosePhoto(pickPhoto)}
                    style={styles.blank}
                  >
                    <Icon name="image-plus" size={44} color={INK.rose} />
                    <AppText style={styles.soft}>{t('memories.flow.photo.hint')}</AppText>
                  </Pressable>
                )}
                <View style={styles.sources}>
                  <Button
                    title={t('memories.flow.photo.gallery')}
                    icon="image-outline"
                    variant="secondary"
                    loading={picking}
                    onPress={() => void choosePhoto(pickPhoto)}
                  />
                  <Button
                    title={t('memories.flow.photo.camera')}
                    icon="camera-outline"
                    variant="secondary"
                    disabled={picking}
                    onPress={() => void choosePhoto(takePhoto)}
                  />
                  {photoUri ? (
                    <Button
                      title={t('memories.flow.photo.remove')}
                      variant="secondary"
                      disabled={picking}
                      onPress={() => change({ photo: null, removePhoto: !!existing?.photoUri })}
                    />
                  ) : null}
                </View>
                {kindRow}
                {titleInput}
                {dayLine}
                {draft.day && draft.day > today ? (
                  <AppText variant="label" style={styles.rose}>
                    {t('memories.flow.plan', { count: daysUntil(draft.day, today) })}
                  </AppText>
                ) : null}
                <PaperInput
                  multiline
                  value={draft.note}
                  onChangeText={(note) => change({ note })}
                  maxLength={NOTE_MAX}
                  placeholder={t('memories.flow.note.placeholder')}
                  accessibilityLabel={t('memories.flow.note.label')}
                  style={styles.stretch}
                />
              </>
            )}
          </Paper>
        </Entrance>

        {message ? <Banner tone="error" message={message} /> : null}

        <WarmButton
          title={t(existing ? 'common.save' : letter ? 'memories.flow.seal' : 'memories.flow.hang')}
          loading={busy}
          disabled={picking}
          onPress={() => void save()}
        />

        <DateTimeSheet
          visible={dating}
          mode={letter ? 'date' : 'datetime'}
          timeOptional
          time={draft.time}
          date={draft.day ?? opening}
          min={letter ? opening : FIRST_DAY}
          max={LAST_DAY}
          onDone={({ date, time }) => {
            if (!date) return;
            change(letter ? { day: date } : { day: date, time });
          }}
          onDismiss={() => setDating(false)}
        />

        <Dialog
          visible={leaving}
          title={t('memories.flow.discard.title')}
          message={t('memories.flow.discard.message')}
          onDismiss={() => setLeaving(false)}
          actions={[
            { label: t('memories.flow.discard.leave'), variant: 'danger', onPress: router.back },
            {
              label: t('memories.flow.discard.stay'),
              variant: 'ghost',
              onPress: () => setLeaving(false),
            },
          ]}
        />
      </KeyboardScreen>
    </WarmScreen>
  );
}

/** A new memory or letter, or `memoryId` changed by its maker. */
export function MemoryAddScreen({
  spaceId,
  memoryId,
  kind,
}: {
  spaceId: string;
  memoryId?: string;
  kind?: string;
}) {
  useCoupleRoom(spaceId);
  const data = useMemories(spaceId);
  const startKind = ALL_KINDS.find((k) => k === kind) ?? 'moment';

  if (!memoryId) return <Editor data={data} startKind={startKind} />;
  const existing = data.memories.find((m) => m.id === memoryId && m.mine);
  if (existing) {
    return <Editor key={existing.id} data={data} existing={existing} startKind={existing.kind} />;
  }
  return <Missing loading={data.loading} error={data.error} onRetry={data.reload} />;
}

const styles = StyleSheet.create({
  clear: { backgroundColor: 'transparent' },
  content: { paddingHorizontal: Spacing.three, gap: Spacing.three },
  card: { alignItems: 'center', gap: Spacing.snug },
  stretch: { alignSelf: 'stretch' },
  center: { textAlign: 'center' },
  envelope: { alignSelf: 'center' },
  ink: { color: INK.ink },
  soft: { color: INK.soft },
  rose: { color: INK.rose },
  kinds: { alignItems: 'center', gap: Spacing.one },
  kindIcons: { flexDirection: 'row', gap: Spacing.one },
  kind: {
    width: KIND_SIZE,
    height: KIND_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.pill,
    backgroundColor: INK.blank,
  },
  kindPicked: { backgroundColor: INK.rose },
  blank: {
    alignSelf: 'stretch',
    aspectRatio: 1.6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    borderRadius: 3,
    backgroundColor: INK.blank,
  },
  sources: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  day: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 48,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    backgroundColor: INK.blank,
  },
  shortcuts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  letterInput: { minHeight: 220 },
});
