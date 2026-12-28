/** Adding to the month: what it is, then words, a picture or a voice, then private or shared. */
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';

import {
  AppText,
  Banner,
  Button,
  Entrance,
  KeyboardScreen,
  OptionRow,
  PaperField,
  SwitchRow,
  WarmButton,
  WarmScreen,
  WarmTitle,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useRecording, type Recorded } from '@/features/room/media/use-recording';
import { pickPhoto, takePhoto } from '@/features/room/media/pick-photo';
import { useTranslation } from '@/i18n';

import { addSitItem, editSitItem, newAttempt } from '../api';
import { CATEGORY_ICON, categoryLabel } from '../format';
import { CATEGORIES, type Category, type SitItem } from '../types';
import { useSitDown } from '../use-sit-down';
import { VoicePlay } from './item-card';

const TEXT_MAX = 2000;
const VOICE = { minMs: 1000, maxMs: 120_000, maxBytes: 700 * 1024 };

type Photo = { uri: string; width: number; height: number };

function Form({
  spaceId,
  day,
  editing,
  start,
}: {
  spaceId: string;
  day: string;
  editing?: SitItem;
  start?: Category;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const sit = useSitDown(spaceId);
  const [category, setCategory] = useState<Category | null>(
    editing?.value?.category ?? start ?? null,
  );
  const [text, setText] = useState(editing?.value?.text ?? '');
  // Notes stay mine until I say otherwise; a moment is one of ours.
  const [shared, setShared] = useState(editing?.shared ?? start === 'moment');
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [voice, setVoice] = useState<Recorded | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const attempt = useRef(newAttempt());
  const mic = useRecording(VOICE, (recorded) => {
    setVoice(recorded);
    setPhoto(null);
  });

  async function choose(from: typeof pickPhoto) {
    setMediaError(null);
    try {
      const picked = await from();
      if (!picked) return;
      setPhoto({ uri: picked.uri, width: picked.width, height: picked.height });
      setVoice(null);
    } catch {
      setMediaError(t('sit.errPhoto'));
    }
  }

  function pick(next: Category) {
    setCategory(next);
    if (!editing) setShared(next === 'moment');
  }

  const empty = !text.trim() && !photo && !voice && !editing?.value?.file;

  async function save() {
    if (!category || empty) return;
    const words = text.trim() || undefined;
    const done = await sit.run(() =>
      editing
        ? editSitItem(spaceId, editing.id, shared, {
            ...editing.value,
            category,
            text: words,
          })
        : addSitItem(
            spaceId,
            {
              slot: 'note',
              day,
              shared,
              value: { category, text: words },
              photo: photo ?? undefined,
              voice: voice
                ? { uri: voice.uri, ms: voice.durationMs, wave: voice.waveform }
                : undefined,
            },
            attempt.current,
          ),
    );
    if (done) router.back();
  }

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
          title={t(editing ? 'sit.add.editTitle' : 'sit.add.title')}
          onBack={() => (category && !editing && !start ? setCategory(null) : router.back())}
        />
        {sit.error ? <Banner tone="error" message={sit.error} /> : null}
        {mediaError || mic.error ? (
          <Banner tone="error" message={(mediaError ?? mic.error) as string} />
        ) : null}
        {!category ? (
          <>
            <AppText variant="title" accessibilityRole="header" style={styles.center}>
              {t('sit.add.ask')}
            </AppText>
            {CATEGORIES.map((value, index) => (
              <Entrance key={value} index={index}>
                <OptionRow
                  icon={CATEGORY_ICON[value]}
                  title={t(categoryLabel(value))}
                  onPress={() => pick(value)}
                />
              </Entrance>
            ))}
          </>
        ) : (
          <>
            <AppText variant="title" accessibilityRole="header" style={styles.center}>
              {t(`sit.add.prompt.${category}`)}
            </AppText>
            <PaperField
              label={t('sit.add.words')}
              value={text}
              onChangeText={setText}
              multiline
              maxLength={TEXT_MAX}
            />
            {editing ? null : (
              <>
                <View style={styles.row}>
                  <Button
                    title={t('sit.add.camera')}
                    icon="camera-outline"
                    variant="secondary"
                    onPress={() => void choose(takePhoto)}
                  />
                  <Button
                    title={t('sit.add.gallery')}
                    icon="image-outline"
                    variant="secondary"
                    onPress={() => void choose(pickPhoto)}
                  />
                  <Button
                    title={t(mic.recording ? 'sit.voice.stop' : 'sit.voice.record')}
                    icon={mic.recording ? 'stop' : 'microphone-outline'}
                    variant="secondary"
                    loading={mic.busy}
                    onPress={() => void (mic.recording ? mic.stop() : mic.start())}
                  />
                </View>
                {mic.denied ? <AppText color="error">{t('sit.voice.denied')}</AppText> : null}
                {photo ? (
                  <Image source={{ uri: photo.uri }} style={styles.photo} contentFit="cover" />
                ) : null}
                {voice ? <VoicePlay uri={voice.uri} /> : null}
                {photo || voice ? (
                  <Button
                    title={t(photo ? 'sit.add.removePhoto' : 'sit.add.removeVoice')}
                    icon="trash-can-outline"
                    variant="dangerText"
                    onPress={() => {
                      setPhoto(null);
                      setVoice(null);
                    }}
                  />
                ) : null}
              </>
            )}
            <SwitchRow
              title={t('sit.add.shared')}
              subtitle={t(shared ? 'sit.add.sharedHint' : 'sit.add.privateHint')}
              value={shared}
              onValueChange={setShared}
            />
            <WarmButton
              title={t('sit.add.save')}
              loading={sit.busy}
              disabled={empty || mic.recording}
              onPress={() => void save()}
            />
          </>
        )}
      </KeyboardScreen>
    </WarmScreen>
  );
}

export function SitAddScreen({
  spaceId,
  day,
  itemId,
  category,
}: {
  spaceId: string;
  day?: string;
  itemId?: string;
  category?: Category;
}) {
  const sit = useSitDown(spaceId);
  const editing = sit.data?.items.find((item) => item.id === itemId);
  // An edit waits for what it edits, so the form never starts empty over it.
  if (itemId && !editing) return null;
  return <Form spaceId={spaceId} day={day ?? sit.today} editing={editing} start={category} />;
}

const styles = StyleSheet.create({
  clear: { backgroundColor: 'transparent' },
  content: { paddingHorizontal: Spacing.three, gap: Spacing.three },
  center: { textAlign: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  photo: { width: '100%', aspectRatio: 1, borderRadius: 16 },
});
