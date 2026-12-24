import {
  AudioQuality,
  IOSOutputFormat,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
  type RecordingOptions,
} from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { AppText, Banner, Button, Icon } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { keepRoomOpen } from '@/features/room-lock/visit';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { clockText } from '../clock-text';
import {
  VOICE_MAX_BYTES,
  VOICE_MAX_MS,
  VOICE_MIN_MS,
  loudness,
  toBars,
  type LocalVoice,
} from '../logic';
import { VoicePlayer } from './voice-player';

/** Mono AAC at 32 kbps: two minutes are about half a megabyte. */
const OPTIONS: RecordingOptions = {
  extension: '.m4a',
  sampleRate: 22050,
  numberOfChannels: 1,
  bitRate: 32000,
  isMeteringEnabled: true,
  android: { outputFormat: 'mpeg4', audioEncoder: 'aac' },
  ios: { outputFormat: IOSOutputFormat.MPEG4AAC, audioQuality: AudioQuality.MEDIUM },
  web: {},
};

/**
 * Record, listen, then send or throw away. The microphone is asked for on the first tap of the
 * record button, never before.
 */
export function VoiceRecorder({ onSend }: { onSend: (voice: LocalVoice) => void }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const recorder = useAudioRecorder(OPTIONS);
  const status = useAudioRecorderState(recorder, 100);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<LocalVoice | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [denied, setDenied] = useState(false);
  const samples = useRef<number[]>([]);
  const length = useRef(0);

  useEffect(() => {
    if (!recording || !status.isRecording) return;
    length.current = status.durationMillis;
    samples.current.push(loudness(status.metering ?? -60));
  }, [recording, status]);

  // Leaving gives the speaker back to normal.
  useEffect(
    () => () => {
      void setAudioModeAsync({ allowsRecording: false });
    },
    [],
  );

  async function start() {
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      // The permission question is a system window: it does not leave the Room.
      const permission = await keepRoomOpen(() => requestRecordingPermissionsAsync());
      if (!permission.granted) {
        setDenied(true);
        return;
      }
      setDenied(false);
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      samples.current = [];
      length.current = 0;
      recorder.record();
      setRecording(true);
    } catch {
      setError(t('media.err.record'));
    } finally {
      setBusy(false);
    }
  }

  async function stop() {
    setRecording(false);
    setBusy(true);
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false });
      const uri = recorder.uri;
      if (!uri) throw new Error('no file');
      const durationMs = Math.min(Math.round(length.current), VOICE_MAX_MS);
      if (durationMs < VOICE_MIN_MS) return setError(t('media.err.tooShort'));
      const bytes = (await (await fetch(uri)).arrayBuffer()).byteLength;
      if (bytes > VOICE_MAX_BYTES) return setError(t('media.err.tooLarge'));
      setDone({ uri, durationMs, waveform: toBars(samples.current) });
    } catch {
      setError(t('media.err.record'));
    } finally {
      setBusy(false);
    }
  }

  // Two minutes is the most; it stops by itself.
  useEffect(() => {
    if (!recording) return;
    const timer = setTimeout(() => void stop(), VOICE_MAX_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one timer for each recording
  }, [recording]);

  return (
    <View style={styles.box}>
      <AppText variant="heading" accessibilityRole="header">
        {t('media.voice.title')}
      </AppText>
      {denied ? (
        <>
          <Banner tone="warning" message={t('media.voice.denied')} />
          <Button
            title={t('media.voice.openSettings')}
            variant="secondary"
            onPress={() => void Linking.openSettings()}
          />
        </>
      ) : null}
      {error ? <Banner tone="error" message={error} /> : null}
      {recording ? (
        <View style={styles.live} accessibilityLiveRegion="polite">
          <Icon
            name="microphone"
            size={40 + loudness(status.metering ?? -60) / 5}
            color={theme.couple}
          />
          <AppText variant="title">{clockText(status.durationMillis)}</AppText>
          <AppText variant="caption" color="textSecondary">
            {t('media.voice.limit')}
          </AppText>
        </View>
      ) : done ? (
        <View style={styles.live}>
          <VoicePlayer uri={done.uri} durationMs={done.durationMs} waveform={done.waveform} />
        </View>
      ) : (
        <AppText color="textSecondary">{t('media.voice.hint')}</AppText>
      )}
      {recording ? (
        <Button title={t('media.voice.stop')} icon="stop" onPress={() => void stop()} />
      ) : done ? (
        <>
          <Button title={t('media.voice.send')} icon="send" onPress={() => onSend(done)} />
          <Button title={t('media.voice.again')} variant="ghost" onPress={() => void start()} />
        </>
      ) : (
        <Button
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
  live: { alignItems: 'center', gap: Spacing.two, minHeight: 96, justifyContent: 'center' },
});
