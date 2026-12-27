import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useEffect, useState } from 'react';
import { I18nManager, Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { MinTarget, Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';
import { numberLineRow } from '@/lib/direction';

import { clockText } from '../clock-text';
import { useEarpiece } from '../earpiece';
import type { LocalVoice } from '../logic';
import { useVoiceControl } from '../voice-playback';
import { ListenWave } from './waveforms';

/** Mounted on the first tap, so the file is read as it is at this pause. */
function Playing({
  uri,
  durationMs,
  levels,
  toggled,
  onState,
}: {
  uri: string;
  durationMs: number;
  levels: number[];
  /** Counts the taps on play and pause. */
  toggled: number;
  onState: (playing: boolean) => void;
}) {
  const player = useAudioPlayer(uri, { updateInterval: 100 });
  const status = useAudioPlayerStatus(player);
  const control = useVoiceControl(player);
  useEarpiece(player, status.playing);

  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
  }, []);
  useEffect(() => {
    if (toggled % 2 === 1) control.play(durationMs / 1000);
    else control.pause();
  }, [control, toggled, durationMs]);
  useEffect(() => {
    onState(status.playing);
  }, [onState, status.playing]);
  useEffect(() => {
    if (status.didJustFinish) control.finished();
  }, [control, status.didJustFinish]);

  // The file is still open while paused, so its own length is not known: the recorder's is used.
  return <ListenWave levels={levels} played={(status.currentTime * 1000) / durationMs} />;
}

/** Play, the waveform and the length: the recording so far, before it is sent. */
export function RecordingPreview({ voice, levels }: { voice: LocalVoice; levels: number[] }) {
  const { t } = useTranslation();
  const [toggled, setToggled] = useState(0);
  const [playing, setPlaying] = useState(false);

  return (
    <View style={[styles.row, { flexDirection: numberLineRow(I18nManager.isRTL) }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(playing ? 'media.pause' : 'media.play')}
        // After it finishes the count is odd but nothing plays: skip to the next odd one.
        onPress={() => setToggled((n) => (playing === (n % 2 === 1) ? n + 1 : n + 2))}
        style={styles.play}
      >
        <Icon name={playing ? 'pause' : 'play'} size={28} color="text" />
      </Pressable>
      {toggled > 0 ? (
        <Playing
          uri={voice.uri}
          durationMs={voice.durationMs}
          levels={levels}
          toggled={toggled}
          onState={setPlaying}
        />
      ) : (
        <ListenWave levels={levels} played={0} />
      )}
      <AppText variant="bodyStrong">{clockText(voice.durationMs)}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', gap: Spacing.two, paddingEnd: Spacing.two },
  play: {
    width: MinTarget,
    height: MinTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
