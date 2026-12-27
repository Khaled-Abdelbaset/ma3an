import {
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  type AudioPlayer,
} from 'expo-audio';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { MinTarget, Radius, Spacing, hitSlopFor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/lib/format';

import { clockText } from '../clock-text';
import { nextSpeed } from '../logic';

type Props = {
  /** The signed link or local file; null until it is known. */
  uri: string | null;
  durationMs: number;
  waveform: number[];
  onHold?: () => void;
};

type TrackProps = { waveform: number[]; played: number };

function Bars({ waveform, played }: TrackProps) {
  const theme = useTheme();
  const bars = waveform.length > 0 ? waveform : Array.from({ length: 24 }, () => 20);
  return (
    <View style={styles.bars} accessibilityElementsHidden>
      {bars.map((level, index) => (
        <View
          key={index}
          style={[
            styles.bar,
            {
              height: 4 + (Math.min(100, level) / 100) * 24,
              backgroundColor: index / bars.length < played ? theme.couple : theme.textSecondary,
            },
          ]}
        />
      ))}
    </View>
  );
}

/** Faster, at the same pitch. */
function applySpeed(player: AudioPlayer, speed: number) {
  player.shouldCorrectPitch = true;
  player.setPlaybackRate(speed);
}

/** Mounted on the first tap only, so a long chat does not hold a player per voice note. */
function Playing({
  uri,
  durationMs,
  waveform,
  speed,
  toggled,
  onState,
}: {
  uri: string;
  durationMs: number;
  waveform: number[];
  speed: number;
  /** Counts the taps on play and pause. */
  toggled: number;
  onState: (playing: boolean) => void;
}) {
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);
  const total = durationMs / 1000;

  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
  }, []);
  useEffect(() => {
    applySpeed(player, speed);
  }, [player, speed]);
  useEffect(() => {
    // Odd taps play, even taps pause; a finished note starts over.
    if (toggled % 2 === 1) {
      if (total > 0 && player.currentTime >= total - 0.1) void player.seekTo(0);
      player.play();
    } else {
      player.pause();
    }
  }, [player, toggled, total]);
  useEffect(() => {
    onState(status.playing);
  }, [onState, status.playing]);
  useEffect(() => {
    if (!status.didJustFinish) return;
    // Android still means to play when a note ends, so rewinding alone would start it over.
    player.pause();
    void player.seekTo(0);
  }, [player, status.didJustFinish]);

  return <Bars waveform={waveform} played={total > 0 ? status.currentTime / total : 0} />;
}

/** Play or pause, the loudness bars, the length and a speed chip. Plays only when tapped. */
export function VoicePlayer({ uri, durationMs, waveform, onHold }: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [toggled, setToggled] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const started = toggled > 0 && uri !== null;

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(playing ? 'media.pause' : 'media.play')}
        disabled={uri === null}
        onPress={() => setToggled((n) => (playing === (n % 2 === 1) ? n + 1 : n + 2))}
        onLongPress={onHold}
        style={[styles.play, { backgroundColor: theme.couple }]}
      >
        <Icon name={playing ? 'pause' : 'play'} size={24} color={theme.onPrimary} />
      </Pressable>
      <View style={styles.track}>
        {started ? (
          <Playing
            uri={uri}
            durationMs={durationMs}
            waveform={waveform}
            speed={speed}
            toggled={toggled}
            onState={setPlaying}
          />
        ) : (
          <Bars waveform={waveform} played={0} />
        )}
        <AppText variant="caption" color="textSecondary">
          {clockText(durationMs)}
        </AppText>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('media.speed', { speed: formatNumber(speed) })}
        hitSlop={hitSlopFor(32)}
        onPress={() => setSpeed(nextSpeed)}
        style={[styles.speed, { backgroundColor: theme.surface, borderColor: theme.border }]}
      >
        <AppText variant="caption">{`${formatNumber(speed)}×`}</AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  play: {
    width: MinTarget,
    height: MinTarget,
    borderRadius: MinTarget / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: { gap: Spacing.half },
  bars: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 28 },
  bar: { width: 3, borderRadius: 2 },
  speed: {
    minWidth: 40,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two,
    alignItems: 'center',
    borderRadius: Radius.pill,
  },
});
