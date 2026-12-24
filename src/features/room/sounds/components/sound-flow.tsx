import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  Banner,
  Button,
  Chip,
  Icon,
  KeyboardScreen,
  ScreenHeader,
  TextField,
  type IconName,
} from '@/components/ui';
import { MinTarget, Radius, Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type MessageKey } from '@/i18n';
import { queryKeys } from '@/lib/query/keys';

import { newClientId } from '../../logic';
import { MicrophoneOff, RecordingNow } from '../../media/components/recording-view';
import { VoicePlayer } from '../../media/components/voice-player';
import { sendSound } from '../../media/outbox';
import { useRecording } from '../../media/use-recording';
import { Choice } from '../../scheduled/components/choice';
import { saveRoomSound } from '../api';
import { problemMessage } from '../errors';
import {
  SOUND_ICONS,
  SOUND_ICON_IDS,
  SOUND_MAX_BYTES,
  SOUND_MAX_MS,
  SOUND_MIN_MS,
  SOUND_NAME_MAX,
  cleanName,
  ownSoundItem,
  stepBefore,
  type SoundIcon,
  type SoundStep,
  type SoundTake,
} from '../logic';
import { pickSound } from '../pick-sound';

const LIMITS = { minMs: SOUND_MIN_MS, maxMs: SOUND_MAX_MS, maxBytes: SOUND_MAX_BYTES };

const IDEAS = [
  'media.sound.name.ideaLaugh',
  'media.sound.name.ideaLove',
  'media.sound.name.ideaSong',
] as const satisfies readonly MessageKey[];

/** The recording screen on its own, so the microphone is only held while it is open. */
function RecordStep({ onDone }: { onDone: (take: SoundTake) => void }) {
  const { t } = useTranslation();
  const mic = useRecording(LIMITS, (recorded) =>
    onDone({ ...recorded, id: newClientId(), format: 'm4a' }),
  );
  return (
    <>
      {mic.denied ? <MicrophoneOff /> : null}
      {mic.error ? <Banner tone="error" message={mic.error} /> : null}
      {mic.recording ? (
        <RecordingNow level={mic.level} elapsedMs={mic.elapsedMs} limit={t('media.sound.limit')} />
      ) : null}
      <Button
        title={t(mic.recording ? 'media.voice.stop' : 'media.voice.start')}
        icon={mic.recording ? 'stop' : 'microphone'}
        size="lg"
        fullWidth
        loading={mic.busy}
        onPress={() => void (mic.recording ? mic.stop() : mic.start())}
      />
    </>
  );
}

const HERO: Record<SoundStep, IconName> = {
  start: 'music-note-plus',
  record: 'microphone',
  listen: 'ear-hearing',
  name: 'heart-outline',
  icon: 'palette-outline',
  done: 'heart-multiple',
};

/** R3-6: a sound of our own, one small step at a time: make it, hear it, name it, dress it. */
export function SoundFlow({ spaceId, onClose }: { spaceId: string; onClose: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const client = useQueryClient();
  const userId = useSession().session?.user.id ?? '';
  const [step, setStep] = useState<SoundStep>('start');
  const [take, setTake] = useState<SoundTake | null>(null);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<SoundIcon>('heart');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const go = useCallback((next: SoundStep) => {
    setError(null);
    setStep(next);
  }, []);
  const back = useCallback(() => {
    if (busy) return;
    const before = stepBefore(step);
    if (before) go(before);
    else onClose();
  }, [busy, step, go, onClose]);
  // The phone's back button goes one step back, not out of the whole thing.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        back();
        return true;
      });
      return () => sub.remove();
    }, [back]),
  );

  function keep(made: SoundTake) {
    setTake(made);
    go('listen');
  }

  async function choose() {
    setBusy(true);
    setError(null);
    try {
      const picked = await pickSound();
      if (picked && 'problem' in picked) setError(problemMessage(picked.problem));
      else if (picked) keep(picked);
    } catch {
      setError(t('media.sound.err.open'));
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!take) return;
    setBusy(true);
    setError(null);
    const saved = await saveRoomSound(spaceId, take, cleanName(name), icon);
    setBusy(false);
    if (saved.error !== null) return setError(saved.error);
    void client.invalidateQueries({ queryKey: queryKeys.roomSounds(userId, spaceId) });
    void client.invalidateQueries({ queryKey: queryKeys.roomStorage(userId, spaceId) });
    go('done');
  }

  function sendNow() {
    if (take) void sendSound({ client, userId, spaceId }, ownSoundItem(take.id));
    onClose();
  }

  return (
    <KeyboardScreen
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.four },
      ]}
    >
      <ScreenHeader title={t('media.sound.make')} onBack={back} />
      <View style={styles.hero}>
        <Icon
          name={step === 'done' ? SOUND_ICONS[icon] : HERO[step]}
          size={48}
          color="coupleText"
        />
        <AppText variant="heading" accessibilityRole="header" style={styles.center}>
          {step === 'done'
            ? t('media.sound.done.title', { name: cleanName(name) })
            : t(`media.sound.${step}.title`)}
        </AppText>
        <AppText color="textSecondary" style={styles.center}>
          {t(`media.sound.${step}.hint`)}
        </AppText>
      </View>
      {error ? <Banner tone="error" message={error} /> : null}

      {step === 'start' ? (
        <>
          <Choice
            icon="microphone"
            title={t('media.sound.start.record')}
            selected={false}
            onPress={() => {
              if (!busy) go('record');
            }}
          />
          <Choice
            icon="folder-music-outline"
            title={t('media.sound.start.file')}
            selected={false}
            onPress={() => {
              if (!busy) void choose();
            }}
          />
        </>
      ) : null}

      {step === 'record' ? <RecordStep onDone={keep} /> : null}

      {step === 'listen' && take ? (
        <>
          <View style={styles.player}>
            <VoicePlayer
              key={take.id}
              uri={take.uri}
              durationMs={take.durationMs}
              waveform={take.waveform}
            />
          </View>
          <Button
            title={t('media.sound.listen.keep')}
            size="lg"
            fullWidth
            onPress={() => go('name')}
          />
          <Button
            title={t('media.sound.listen.again')}
            variant="ghost"
            onPress={() => go('start')}
          />
        </>
      ) : null}

      {step === 'name' ? (
        <>
          <TextField
            label={t('media.sound.name.label')}
            value={name}
            onChangeText={setName}
            maxLength={SOUND_NAME_MAX}
            autoFocus
          />
          <View style={styles.chips}>
            {IDEAS.map((key) => (
              <Chip key={key} label={t(key)} onPress={() => setName(t(key))} />
            ))}
          </View>
          <Button
            title={t('later.continue')}
            size="lg"
            fullWidth
            disabled={cleanName(name) === ''}
            onPress={() => go('icon')}
          />
        </>
      ) : null}

      {step === 'icon' ? (
        <>
          <View style={styles.icons} accessibilityRole="radiogroup">
            {SOUND_ICON_IDS.map((id) => (
              <Pressable
                key={id}
                accessibilityRole="radio"
                accessibilityLabel={t(`media.sound.icon.${id}`)}
                accessibilityState={{ selected: id === icon }}
                onPress={() => setIcon(id)}
                style={[
                  styles.icon,
                  {
                    backgroundColor: id === icon ? theme.coupleSoft : theme.surface,
                    borderColor: id === icon ? theme.couple : theme.border,
                  },
                ]}
              >
                <Icon name={SOUND_ICONS[id]} size={30} color="coupleText" />
              </Pressable>
            ))}
          </View>
          <Button
            title={t('media.sound.icon.save')}
            icon="heart"
            size="lg"
            fullWidth
            loading={busy}
            onPress={() => void save()}
          />
        </>
      ) : null}

      {step === 'done' ? (
        <>
          <Button
            title={t('media.sound.done.send')}
            icon="send"
            size="lg"
            fullWidth
            onPress={sendNow}
          />
          <Button title={t('media.sound.done.later')} variant="ghost" onPress={onClose} />
        </>
      ) : null}
    </KeyboardScreen>
  );
}

const ICON_SIDE = MinTarget + Spacing.three;

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.three, gap: Spacing.three },
  hero: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.four },
  center: { textAlign: 'center' },
  player: { alignItems: 'center', paddingVertical: Spacing.three },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  icons: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: Spacing.snug },
  icon: {
    width: ICON_SIDE,
    height: ICON_SIDE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
});
