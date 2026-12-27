import {
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  type AudioPlayer,
} from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { I18nManager, Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { MinTarget, Radius, Spacing, hitSlopFor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/lib/format';

import { clockText } from '../clock-text';
import { useEarpiece } from '../earpiece';
import { nextSpeed } from '../logic';
import { useSeekableVoice } from '../use-seekable-voice';
import { seekShare, useVoiceControl } from '../voice-playback';

type Props = {
  /** The signed link or local file; null until it is known. */
  uri: string | null;
  durationMs: number;
  waveform: number[];
  onHold?: () => void;
  /** It started to sound, once for this bubble. */
  onPlayed?: () => void;
  /** The sent time and ticks, on the same line as the length. */
  stamp?: React.ReactNode;
};

type TrackProps = { waveform: number[]; played: number };

/** One tap, kept as an object so that the same tap twice is heard twice. */
type Request = { to: 'play' | 'pause' } | { to: 'jump'; share: number };

function Bars({ waveform, played }: TrackProps) {
  const theme = useTheme();
  const bars = waveform.length > 0 ? waveform : Array.from({ length: 24 }, () => 20);
  return (
    // The taps go to the row around the bars, so their place is measured from its edge.
    <View style={styles.bars} accessibilityElementsHidden pointerEvents="none">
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

/** A tap on the bars jumps to that point; holding them is holding the message. */
function SeekArea({
  onSeek,
  onHold,
  children,
}: {
  onSeek: (share: number) => void;
  onHold?: () => void;
  children: React.ReactNode;
}) {
  const width = useRef(0);
  return (
    <Pressable
      // Play and pause is the control a screen reader gets.
      accessible={false}
      onLayout={(e) => {
        width.current = e.nativeEvent.layout.width;
      }}
      onPress={(e) => onSeek(seekShare(e.nativeEvent.locationX, width.current, I18nManager.isRTL))}
      onLongPress={onHold}
    >
      {children}
    </Pressable>
  );
}

type PlayingProps = {
  uri: string;
  durationMs: number;
  waveform: number[];
  speed: number;
  request: Request;
  onState: (playing: boolean) => void;
  onPlayed?: () => void;
};

/** Mounted on the first tap only, so a long chat does not hold a player per voice note. */
function Loading(props: PlayingProps) {
  const uri = useSeekableVoice(props.uri);
  // The tap is kept: the player does what was last asked as soon as it exists.
  return uri === null ? (
    <Bars waveform={props.waveform} played={0} />
  ) : (
    <Playing {...props} uri={uri} />
  );
}

function Playing({ uri, durationMs, waveform, speed, request, onState, onPlayed }: PlayingProps) {
  const player = useAudioPlayer(uri, { updateInterval: 100 });
  const status = useAudioPlayerStatus(player);
  const control = useVoiceControl(player);
  useEarpiece(player, status.playing);
  const total = durationMs / 1000;

  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
  }, []);
  useEffect(() => {
    applySpeed(player, speed);
  }, [player, speed]);
  useEffect(() => {
    if (request.to === 'jump') control.jump(request.share * total);
    else if (request.to === 'play') control.play(total);
    else control.pause();
  }, [control, request, total]);
  useEffect(() => {
    onState(status.playing);
  }, [onState, status.playing]);
  const heard = useRef(false);
  useEffect(() => {
    if (!status.playing || heard.current) return;
    heard.current = true;
    onPlayed?.();
  }, [onPlayed, status.playing]);
  useEffect(() => {
    if (status.didJustFinish) control.finished();
  }, [control, status.didJustFinish]);

  return <Bars waveform={waveform} played={total > 0 ? status.currentTime / total : 0} />;
}

/**
 * As other chat apps draw it: play and the loudness bars, with one line under the bars for the
 * length and the stamp. The speed chip comes once the note is started. Plays only when tapped.
 */
export function VoicePlayer({ uri, durationMs, waveform, onHold, onPlayed, stamp }: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [request, setRequest] = useState<Request | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(playing ? 'media.pause' : 'media.play')}
        disabled={uri === null}
        onPress={() => setRequest({ to: playing ? 'pause' : 'play' })}
        onLongPress={onHold}
        style={[styles.play, { backgroundColor: theme.couple }]}
      >
        <Icon name={playing ? 'pause' : 'play'} size={24} color={theme.onPrimary} />
      </Pressable>
      <View style={styles.track}>
        <SeekArea
          onSeek={(share) => {
            if (uri !== null) setRequest({ to: 'jump', share });
          }}
          onHold={onHold}
        >
          {request && uri !== null ? (
            <Loading
              uri={uri}
              durationMs={durationMs}
              waveform={waveform}
              speed={speed}
              request={request}
              onState={setPlaying}
              onPlayed={onPlayed}
            />
          ) : (
            <Bars waveform={waveform} played={0} />
          )}
        </SeekArea>
        <View style={styles.under}>
          <AppText variant="caption" color="textSecondary">
            {clockText(durationMs)}
          </AppText>
          {stamp}
        </View>
      </View>
      {request ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('media.speed', { speed: formatNumber(speed) })}
          hitSlop={hitSlopFor(32)}
          onPress={() => setSpeed(nextSpeed)}
          style={[styles.speed, { backgroundColor: theme.surface, borderColor: theme.border }]}
        >
          <AppText variant="caption">{`${formatNumber(speed)}×`}</AppText>
        </Pressable>
      ) : null}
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
  under: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: Spacing.two,
  },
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
