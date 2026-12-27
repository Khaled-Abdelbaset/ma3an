import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Banner, Button, Icon, KeyboardScreen, ScreenHeader } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { Envelope } from '@/features/secret/components/envelope';
import { useLocalDay } from '@/features/dates/use-dates';
import { pickPhoto, takePhoto } from '@/features/room/media/pick-photo';
import { useCoupleRoom } from '@/features/room/use-couple-room';
import { useTranslation } from '@/i18n';

import type { Memory, MemoryKind } from '../../types';
import { useMemories } from '../../use-memories';
import { KIND_ICON } from '../format';
import {
  ALL_KINDS,
  KEEPSAKE_KINDS,
  LETTER_MAX,
  NOTE_MAX,
  TITLE_MAX,
  draftOf,
  firstProblem,
  newMemoryOf,
  stepProblem,
  stepsFor,
  type Draft,
  type Problem,
  type Step,
} from '../logic';
import { DayChoice } from './day-choice';
import { Missing } from './missing';
import { INK, Paper, PaperInput, Photo, Rope } from './paper';

type Data = ReturnType<typeof useMemories>;

/** One warm question per screen. An edit can be saved from any of them. */
function Steps({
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
  const editingLetter = existing?.kind === 'letter';
  const steps = stepsFor(draft.kind, editingLetter);
  // An edit opens at what was written; "add a letter" skips the question it already answered.
  const first = existing ? (editingLetter ? 0 : 1) : startKind === 'letter' ? 1 : 0;
  const [index, setIndex] = useState(first);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const [problem, setProblem] = useState<Problem | 'photo' | 'camera' | 'save' | null>(null);

  const step: Step = steps[index];
  const letter = draft.kind === 'letter';
  const savedDay = existing?.day ?? null;
  const last = index === steps.length - 1;

  const change = (next: Partial<Draft>) => {
    setDraft((current) => ({ ...current, ...next }));
    setProblem(null);
  };

  function back() {
    setProblem(null);
    if (index === 0) router.back();
    else setIndex(index - 1);
  }

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (index === 0) return false;
      setProblem(null);
      setIndex(index - 1);
      return true;
    });
    return () => subscription.remove();
  }, [index]);

  function next() {
    const wrong = stepProblem(step, draft, today, savedDay);
    setProblem(wrong);
    if (!wrong) setIndex(index + 1);
  }

  function chooseKind(kind: MemoryKind) {
    // A letter's day is the day it opens, so "today" is not carried over to it.
    const becomesLetter = kind === 'letter' && draft.kind !== 'letter';
    const day = becomesLetter ? null : kind === 'letter' ? draft.day : (draft.day ?? today);
    change({ kind, day });
    setIndex(1);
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
    const wrong = firstProblem(steps, draft, today, savedDay);
    if (wrong) {
      setIndex(steps.indexOf(wrong.step));
      return setProblem(wrong.problem);
    }
    const { day } = draft;
    if (!day) return;
    setBusy(true);
    setProblem(null);
    const input = newMemoryOf({ ...draft, day });
    const saved = existing ? await data.update(existing.id, input) : await data.add(input);
    if (saved) return router.back();
    setBusy(false);
    setProblem('save');
  }

  const savedPhoto = draft.removePhoto ? null : (existing?.photoUri ?? null);
  const photoUri = draft.photo?.uri ?? savedPhoto;
  const kinds: readonly MemoryKind[] = existing ? KEEPSAKE_KINDS : ALL_KINDS;
  const message =
    problem === 'save'
      ? (data.error ?? t('memories.flow.saveFailed'))
      : problem
        ? t(`memories.flow.problem.${problem}`)
        : null;
  const heading =
    step === 'kind'
      ? t('memories.flow.ask.kind')
      : step === 'keepsake'
        ? t('memories.flow.ask.keepsake')
        : step === 'words'
          ? t('memories.flow.ask.words')
          : step === 'title'
            ? t(letter ? 'memories.flow.ask.envelope' : 'memories.flow.ask.title')
            : t(letter ? 'memories.flow.ask.opening' : 'memories.flow.ask.day');

  return (
    <KeyboardScreen
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
      ]}
    >
      <ScreenHeader
        title={t(existing ? 'memories.flow.editTitle' : 'memories.flow.addTitle')}
        onBack={back}
      />
      <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no">
        {steps.map((name, at) => (
          <Icon
            key={name}
            name={at <= index ? 'heart' : 'heart-outline'}
            size={14}
            color="coupleText"
          />
        ))}
      </View>
      <AppText variant="title" accessibilityRole="header" style={styles.center}>
        {heading}
      </AppText>

      {step === 'kind' ? (
        <View style={styles.kinds}>
          {kinds.map((kind, at) => (
            <Pressable
              key={kind}
              accessibilityRole="button"
              accessibilityLabel={t(`memories.flow.kind.${kind}`)}
              accessibilityState={{ selected: draft.kind === kind }}
              onPress={() => chooseKind(kind)}
              style={styles.kind}
            >
              <Paper tilt={at % 2 ? 2 : -2} style={styles.kindCard}>
                <Icon name={KIND_ICON[kind]} size={36} color={INK.rose} />
                <AppText variant="bodyStrong" style={[styles.center, { color: INK.ink }]}>
                  {t(`memories.flow.kind.${kind}`)}
                </AppText>
              </Paper>
            </Pressable>
          ))}
        </View>
      ) : null}

      {step === 'keepsake' ? (
        <View>
          <Rope />
          <Paper tilt={-1.5}>
            {photoUri ? (
              <Photo uri={photoUri} label={t('memories.flow.photo.label')} />
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('memories.flow.photo.gallery')}
                onPress={() => void choosePhoto(pickPhoto)}
                style={styles.blank}
              >
                <Icon name="image-plus" size={44} color={INK.rose} />
                <AppText style={{ color: INK.soft }}>{t('memories.flow.photo.hint')}</AppText>
              </Pressable>
            )}
            <PaperInput
              multiline
              value={draft.note}
              onChangeText={(note) => change({ note })}
              maxLength={NOTE_MAX}
              placeholder={t('memories.flow.note.placeholder')}
              accessibilityLabel={t('memories.flow.note.label')}
            />
          </Paper>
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
                variant="ghost"
                disabled={picking}
                onPress={() => change({ photo: null, removePhoto: !!existing?.photoUri })}
              />
            ) : null}
          </View>
        </View>
      ) : null}

      {step === 'words' ? (
        <Paper tilt={-0.8} style={styles.sheet}>
          <Icon name="heart" size={22} color={INK.rose} />
          <PaperInput
            multiline
            value={draft.note}
            onChangeText={(note) => change({ note })}
            maxLength={LETTER_MAX}
            placeholder={t('memories.flow.letter.placeholder')}
            accessibilityLabel={t('memories.flow.letter.label')}
            style={styles.letterInput}
          />
        </Paper>
      ) : null}

      {step === 'title' ? (
        <View>
          <Rope />
          <Paper tilt={1.5}>
            {letter ? (
              <View style={styles.blank}>
                <Envelope width={150} />
              </View>
            ) : photoUri ? (
              <Photo uri={photoUri} label={t('memories.flow.photo.label')} />
            ) : (
              <View style={styles.blank}>
                <Icon name={KIND_ICON[draft.kind]} size={48} color={INK.rose} />
              </View>
            )}
            <PaperInput
              value={draft.title}
              onChangeText={(title) => change({ title })}
              maxLength={TITLE_MAX}
              placeholder={t(
                letter ? 'memories.flow.title.letter' : `memories.flow.title.${draft.kind}`,
              )}
              accessibilityLabel={t('memories.flow.title.label')}
              returnKeyType="next"
              onSubmitEditing={next}
            />
          </Paper>
        </View>
      ) : null}

      {step === 'day' ? (
        <>
          <DayChoice
            letter={letter}
            value={draft.day}
            today={today}
            onChange={(day) => change({ day })}
            time={draft.time}
            onTime={(time) => change({ time })}
          />
          <AppText color="textSecondary" style={styles.center}>
            {t(letter ? 'memories.flow.day.letterHint' : 'memories.flow.day.planHint')}
          </AppText>
        </>
      ) : null}

      {message ? <Banner tone="error" message={message} /> : null}

      {last ? (
        <Button
          title={t(existing ? 'common.save' : letter ? 'memories.flow.seal' : 'memories.flow.hang')}
          size="lg"
          fullWidth
          loading={busy}
          onPress={() => void save()}
        />
      ) : step !== 'kind' ? (
        <>
          <Button title={t('memories.flow.next')} size="lg" fullWidth onPress={next} />
          {existing ? (
            <Button
              title={t('common.save')}
              variant="ghost"
              fullWidth
              loading={busy}
              onPress={() => void save()}
            />
          ) : null}
        </>
      ) : null}
    </KeyboardScreen>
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

  if (!memoryId) return <Steps data={data} startKind={startKind} />;
  const existing = data.memories.find((m) => m.id === memoryId && m.mine);
  if (existing) {
    return <Steps key={existing.id} data={data} existing={existing} startKind={existing.kind} />;
  }
  return <Missing loading={data.loading} error={data.error} onRetry={data.reload} />;
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.four, gap: Spacing.three },
  center: { textAlign: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.one },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  kind: { width: '47%', marginBottom: Spacing.three },
  kindCard: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.four },
  blank: {
    aspectRatio: 1.4,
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
    marginTop: Spacing.three,
  },
  sheet: { padding: Spacing.three, alignItems: 'center' },
  letterInput: { alignSelf: 'stretch', minHeight: 260 },
});
