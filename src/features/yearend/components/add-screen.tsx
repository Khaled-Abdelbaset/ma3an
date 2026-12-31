/**
 * One thing at a time: its words, its picture, sound or clip, and save. A letter, a capsule and
 * the midnight wish are sealed with wax, by holding it.
 */
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  Banner,
  Button,
  Dialog,
  KeyboardScreen,
  PaperField,
  WarmButton,
  WarmScreen,
  WarmTitle,
  WaxSeal,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useRecording } from '@/features/room/media/use-recording';
import { ENVELOPE_ART } from '@/features/secret/components/envelope-art';
import { useTranslation, type MessageKey } from '@/i18n';
import { formatNumber } from '@/lib/format';

import { deleteYearItem, newAttempt, saveYearItem, setCrown, yearFileUri } from '../api';
import { kindHint, kindTitle, monthName } from '../format';
import {
  CROWNS,
  FILE_KIND,
  TEXT_KINDS,
  VOICE_BYTES,
  VOICE_MAX_MS,
  lastPhotoOpen,
  mineOf,
  topMode,
} from '../logic';
import { pickImage, pickSong, pickVideo } from '../media';
import type { PickedFile, YearItem, YearKind } from '../types';
import { useYearEnd } from '../use-yearend';
import { MediaPreview } from './media-preview';

const VOICE = { minMs: 1000, maxMs: VOICE_MAX_MS, maxBytes: VOICE_BYTES };
const SEALED: readonly YearKind[] = ['letter', 'capsule', 'wish'];

type Props = {
  spaceId: string;
  kind: YearKind;
  slot: number;
  refId?: string;
};

function useSavedFile(spaceId: string, item?: YearItem) {
  const [uri, setUri] = useState<string | null>(null);
  const value = item?.value;
  const fileId = value?.file?.id;
  useEffect(() => {
    let alive = true;
    if (value && fileId) {
      void yearFileUri(spaceId, value).then((found) => alive && setUri(found));
    }
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a file never changes under its id
  }, [spaceId, fileId]);
  return fileId ? uri : null;
}

function Form({
  spaceId,
  kind,
  slot,
  refId,
  current,
  question,
  hasTop,
  end,
}: Props & {
  hasTop: boolean;
  current?: YearItem;
  question?: string;
  end: ReturnType<typeof useYearEnd>;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [text, setText] = useState(current?.value?.text ?? '');
  const [picked, setPicked] = useState<PickedFile | null>(null);
  const [working, setWorking] = useState(false);
  const [pickError, setPickError] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const attempt = useRef(newAttempt());
  const saved = useSavedFile(spaceId, current);
  const mic = useRecording(VOICE, (recorded) =>
    setPicked({ uri: recorded.uri, ext: 'm4a', ms: recorded.durationMs }),
  );

  const fileKind = FILE_KIND[kind];
  const takesText = TEXT_KINDS.has(kind);
  const closed =
    kind === 'last' ? !end.window || !lastPhotoOpen(end.window, end.now) : end.phase !== 'adding';
  const hasFile = !!picked || !!current?.value?.file;
  const missing = fileKind ? !hasFile : !text.trim();
  const subtitle =
    kind === 'photo'
      ? monthName(slot)
      : kind === 'top'
        ? t('year.add.crownPlace', { place: formatNumber(slot) })
        : kind === 'answer'
          ? question
          : t(kindHint(kind));

  async function choose(from: () => Promise<PickedFile | null>) {
    setPickError(null);
    setWorking(true);
    try {
      const file = await from();
      if (file) setPicked(file);
    } catch (e) {
      const message = (e as Error).message;
      setPickError(t(message.startsWith('year.') ? (message as MessageKey) : 'year.errPhoto'));
    } finally {
      setWorking(false);
    }
  }

  async function save() {
    if (missing || !end.window || end.busy) return;
    const done = await end.run(() =>
      saveYearItem(
        spaceId,
        {
          year: end.window!.year,
          kind,
          slot,
          refId,
          text,
          picked: picked ?? undefined,
        },
        attempt.current,
        current,
      ),
    );
    if (done) router.back();
  }

  async function remove() {
    setRemoving(false);
    if (current && (await end.run(() => deleteYearItem(current.id)))) router.back();
  }

  const buttons = (first: () => Promise<PickedFile | null>, camera: typeof first) => (
    <View style={styles.row}>
      <Button
        title={t('year.add.camera')}
        icon="camera-outline"
        variant="secondary"
        disabled={working || closed}
        onPress={() => void choose(camera)}
      />
      <Button
        title={t('year.add.gallery')}
        icon="image-outline"
        variant="secondary"
        disabled={working || closed}
        onPress={() => void choose(first)}
      />
    </View>
  );

  return (
    <KeyboardScreen
      style={styles.clear}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
      ]}
    >
      <WarmTitle title={t(kindTitle(kind))} subtitle={subtitle} onBack={() => router.back()} />
      {end.error ? <Banner tone="error" message={end.error} /> : null}
      {pickError || mic.error ? (
        <Banner tone="error" message={(pickError ?? mic.error) as string} />
      ) : null}
      {closed ? <Banner tone="error" message={t('year.errClosed')} /> : null}

      {kind === 'photo' || kind === 'top' || kind === 'chat' || kind === 'last'
        ? buttons(
            () => pickImage(kind),
            () => pickImage(kind, true),
          )
        : null}
      {kind === 'video'
        ? buttons(
            () => pickVideo(),
            () => pickVideo(true),
          )
        : null}
      {kind === 'voice' ? (
        <>
          <Button
            title={t(mic.recording ? 'year.add.stop' : 'year.add.record')}
            icon={mic.recording ? 'stop' : 'microphone-outline'}
            variant="secondary"
            loading={mic.busy}
            disabled={closed}
            onPress={() => void (mic.recording ? mic.stop() : mic.start())}
          />
          {mic.denied ? <AppText color="error">{t('year.add.denied')}</AppText> : null}
        </>
      ) : null}
      {kind === 'song' ? (
        <>
          <Button
            title={t('year.add.song')}
            icon="music-note-plus"
            variant="secondary"
            disabled={working || closed}
            onPress={() => void choose(pickSong)}
          />
          <AppText style={styles.center}>{picked?.name ?? current?.value?.name ?? ''}</AppText>
        </>
      ) : null}
      {working ? (
        <AppText color="textSecondary" style={styles.center} accessibilityLiveRegion="polite">
          {t('year.add.working')}
        </AppText>
      ) : null}
      {fileKind && (picked?.uri ?? saved) ? (
        <MediaPreview uri={(picked?.uri ?? saved) as string} kind={fileKind} />
      ) : null}

      {takesText ? (
        <PaperField
          label={t(fileKind ? 'year.add.caption' : 'year.add.words')}
          value={text}
          onChangeText={setText}
          multiline={kind !== 'word'}
          editable={!closed}
        />
      ) : null}

      {kind === 'photo' && current && !hasTop ? (
        <View style={styles.row}>
          {CROWNS.map((place) => (
            <Button
              key={place}
              title={t('year.add.crownPlace', { place: formatNumber(place) })}
              icon="crown-outline"
              variant={current.crown === place ? 'primary' : 'secondary'}
              disabled={closed || end.busy}
              onPress={() =>
                void end.run(() => setCrown(current.id, current.crown === place ? null : place))
              }
            />
          ))}
        </View>
      ) : null}

      {kind === 'last' ? null : (
        <AppText variant="caption" color="textSecondary" style={styles.center}>
          {t(kind === 'question' ? 'year.questions.seen' : 'year.add.hidden')}
        </AppText>
      )}
      {SEALED.includes(kind) ? (
        <View style={styles.seal}>
          <WaxSeal
            source={ENVELOPE_ART.seal}
            label={t('year.add.sealLabel')}
            disabled={missing || closed}
            loading={end.busy}
            onDone={() => void save()}
          />
          <AppText variant="caption" color="textSecondary">
            {t('year.add.seal')}
          </AppText>
        </View>
      ) : (
        <WarmButton
          title={t('year.add.save')}
          loading={end.busy}
          disabled={missing || closed || working || mic.recording}
          onPress={() => void save()}
        />
      )}
      {current ? (
        <Button
          title={t('year.add.remove')}
          icon="trash-can-outline"
          variant="dangerText"
          disabled={closed || end.busy}
          onPress={() => setRemoving(true)}
        />
      ) : null}
      <Dialog
        visible={removing}
        title={t('year.add.remove')}
        onDismiss={() => setRemoving(false)}
        actions={[
          { label: t('common.delete'), variant: 'danger', onPress: () => void remove() },
          { label: t('common.cancel'), variant: 'ghost', onPress: () => setRemoving(false) },
        ]}
      />
    </KeyboardScreen>
  );
}

export function YearAddScreen(props: Props) {
  const end = useYearEnd(props.spaceId);
  const { kind, slot, refId } = props;
  const mine = end.window ? mineOf(end.items, end.window.year) : [];
  const current = mine.find((item) =>
    refId ? item.refId === refId : item.kind === kind && item.slot === slot,
  );
  return (
    <WarmScreen>
      {/* Waits for what is already there, so a form never starts empty over it. */}
      {end.ready && end.window ? (
        <Form
          key={current?.id ?? 'new'}
          {...props}
          end={end}
          current={current}
          hasTop={topMode(mine) === 'own'}
          question={end.items.find((item) => item.id === refId)?.value?.text}
        />
      ) : null}
    </WarmScreen>
  );
}

const styles = StyleSheet.create({
  clear: { backgroundColor: 'transparent' },
  content: { paddingHorizontal: Spacing.three, gap: Spacing.three },
  center: { textAlign: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: Spacing.two },
  seal: { alignItems: 'center', gap: Spacing.two },
});
