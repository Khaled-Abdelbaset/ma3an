import {
  AudioQuality,
  IOSOutputFormat,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
  type RecordingOptions,
} from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, StyleSheet, View } from 'react-native';

import { AppText, Banner, Button, Icon } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { clockText } from '@/features/room/media/clock-text';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { VOICE_SECRET_MAX_BYTES, VOICE_SECRET_MAX_MS, VOICE_SECRET_MIN_MS } from '../logic';
import { discardRecording, takeRecording } from '../voice-file';
import { VoiceSound } from './voice-sound';

/** The settings of the Room's voice notes: mono AAC at 32 kbps, about 80 KB for twenty seconds. */
const OPTIONS: RecordingOptions = {
  extension: '.m4a',
  sampleRate: 22050,
  numberOfChannels: 1,
  bitRate: 32000,
  android: { outputFormat: 'mpeg4', audioEncoder: 'aac' },
  ios: { outputFormat: IOSOutputFormat.MPEG4AAC, audioQuality: AudioQuality.MEDIUM },
  web: {},
};

/** A recording held in memory only. */
export type SecretVoice = { audio: string; durationMs: number };

type Props = {
  value: SecretVoice | null;
  onChange: (voice: SecretVoice | null) => void;
};

/**
 * Record up to twenty seconds, listen back, record again. The file the recorder writes is read into
 * memory and deleted as soon as recording stops; leaving the step or the app throws away a
 * recording in progress.
 */
export function VoiceRecord({ value, onChange }: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const recorder = useAudioRecorder(OPTIONS);
  const status = useAudioRecorderState(recorder, 200);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [denied, setDenied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The recorder's file while there is one. */
  const file = useRef<string | null>(null);
  const since = useRef(0);
  const alive = useRef(true);

  const stop = useCallback(
    async (keep: boolean) => {
      const uri = file.current;
      if (!uri) return;
      file.current = null;
      const durationMs = Math.min(Date.now() - since.current, VOICE_SECRET_MAX_MS);
      setRecording(false);
      setBusy(true);
      try {
        await recorder.stop();
        await setAudioModeAsync({ allowsRecording: false });
        if (!keep) return discardRecording(uri);
        const audio = await takeRecording(uri);
        if (!alive.current) return;
        if (durationMs < VOICE_SECRET_MIN_MS) return setError(t('media.err.tooShort'));
        // Base64 is four characters for three bytes.
        if ((audio.length * 3) / 4 > VOICE_SECRET_MAX_BYTES) {
          return setError(t('media.err.tooLarge'));
        }
        onChange({ audio, durationMs });
      } catch {
        discardRecording(uri);
        if (alive.current) setError(t('media.err.record'));
      } finally {
        if (alive.current) setBusy(false);
      }
    },
    [recorder, onChange, t],
  );

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      // The recorder is released with this component; only its file is left to remove.
      if (file.current) discardRecording(file.current);
      file.current = null;
      void setAudioModeAsync({ allowsRecording: false });
    };
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') return;
      setListening(false);
      void stop(false);
    });
    return () => sub.remove();
  }, [stop]);

  // Twenty seconds is the most; it stops by itself.
  useEffect(() => {
    if (!recording) return;
    const timer = setTimeout(() => void stop(true), VOICE_SECRET_MAX_MS);
    return () => clearTimeout(timer);
  }, [recording, stop]);

  async function start() {
    setBusy(true);
    setError(null);
    setListening(false);
    onChange(null);
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!alive.current) return;
      setDenied(!permission.granted);
      if (!permission.granted) return;
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      if (!alive.current) {
        if (recorder.uri) discardRecording(recorder.uri);
        return;
      }
      file.current = recorder.uri;
      since.current = Date.now();
      recorder.record();
      setRecording(true);
    } catch {
      if (alive.current) setError(t('media.err.record'));
    } finally {
      if (alive.current) setBusy(false);
    }
  }

  return (
    <View style={styles.box}>
      {denied ? (
        <>
          <Banner tone="warning" message={t('media.voice.denied')} />
          <Button
            fullWidth
            title={t('media.voice.openSettings')}
            variant="secondary"
            onPress={() => void Linking.openSettings()}
          />
        </>
      ) : null}
      {error ? <Banner tone="error" message={error} /> : null}

      <View style={styles.stage} accessibilityLiveRegion="polite">
        {value && listening ? (
          <VoiceSound
            audio={value.audio}
            durationMs={value.durationMs}
            onEnd={() => setListening(false)}
          />
        ) : (
          <>
            <Icon
              name={value ? 'check-circle-outline' : 'microphone'}
              size={56}
              color={recording ? theme.couple : theme.textSecondary}
            />
            <AppText variant="title">
              {clockText(recording ? status.durationMillis : (value?.durationMs ?? 0))}
            </AppText>
            <AppText variant="caption" color="textSecondary" style={styles.text}>
              {t(value ? 'secret.voice.ready' : 'secret.voice.limit')}
            </AppText>
          </>
        )}
      </View>

      {recording ? (
        <Button
          fullWidth
          title={t('media.voice.stop')}
          icon="stop"
          onPress={() => void stop(true)}
        />
      ) : value ? (
        <>
          <Button
            fullWidth
            title={t(listening ? 'media.pause' : 'secret.voice.listen')}
            icon={listening ? 'stop' : 'play'}
            variant="secondary"
            onPress={() => setListening(!listening)}
          />
          <Button
            fullWidth
            title={t('media.voice.again')}
            variant="ghost"
            onPress={() => void start()}
          />
        </>
      ) : (
        <Button
          fullWidth
          title={t('media.voice.start')}
          icon="microphone"
          loading={busy}
          onPress={() => void start()}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.three },
  stage: { alignItems: 'center', justifyContent: 'center', gap: Spacing.two, minHeight: 168 },
  text: { textAlign: 'center' },
});
