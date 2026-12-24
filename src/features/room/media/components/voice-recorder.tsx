import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Banner, Button } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';

import { VOICE_MAX_BYTES, VOICE_MAX_MS, VOICE_MIN_MS, type LocalVoice } from '../logic';
import { useRecording } from '../use-recording';
import { MicrophoneOff, RecordingNow } from './recording-view';
import { VoicePlayer } from './voice-player';

const LIMITS = { minMs: VOICE_MIN_MS, maxMs: VOICE_MAX_MS, maxBytes: VOICE_MAX_BYTES };

/** Record, listen, then send or throw away. */
export function VoiceRecorder({
  onSend,
  onUnsent,
}: {
  onSend: (voice: LocalVoice) => void;
  /** True while there is a recording that closing would throw away. */
  onUnsent?: (unsent: boolean) => void;
}) {
  const { t } = useTranslation();
  const [done, setDone] = useState<LocalVoice | null>(null);
  const mic = useRecording(LIMITS, ({ uri, durationMs, waveform }) =>
    setDone({ uri, durationMs, waveform }),
  );

  const unsent = mic.recording || mic.busy || done !== null;
  useEffect(() => {
    onUnsent?.(unsent);
  }, [unsent, onUnsent]);

  function start() {
    setDone(null);
    void mic.start();
  }

  return (
    <View style={styles.box}>
      <AppText variant="heading" accessibilityRole="header">
        {t('media.voice.title')}
      </AppText>
      {mic.denied ? <MicrophoneOff /> : null}
      {mic.error ? <Banner tone="error" message={mic.error} /> : null}
      {mic.recording ? (
        <RecordingNow level={mic.level} elapsedMs={mic.elapsedMs} limit={t('media.voice.limit')} />
      ) : done ? (
        <View style={styles.player}>
          <VoicePlayer uri={done.uri} durationMs={done.durationMs} waveform={done.waveform} />
        </View>
      ) : (
        <AppText color="textSecondary">{t('media.voice.hint')}</AppText>
      )}
      {mic.recording ? (
        <Button title={t('media.voice.stop')} icon="stop" onPress={() => void mic.stop()} />
      ) : done ? (
        <>
          <Button title={t('media.voice.send')} icon="send" onPress={() => onSend(done)} />
          <Button title={t('media.voice.again')} variant="ghost" onPress={start} />
        </>
      ) : (
        <Button
          title={t('media.voice.start')}
          icon="microphone"
          loading={mic.busy}
          onPress={start}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.three },
  player: { alignItems: 'center', minHeight: 96, justifyContent: 'center' },
});
