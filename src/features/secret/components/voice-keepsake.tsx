import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { clockText } from '@/features/room/media/clock-text';
import { useEarpiece } from '@/features/room/media/earpiece';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { haptic, useMotion } from '@/lib/motion';

import { voiceUri } from '../logic';

const BUTTON = 112;
/** Rises and falls twice, like a heartbeat. */
const BARS = [10, 16, 28, 44, 30, 18, 12, 20, 34, 52, 38, 24, 14, 22, 32, 18, 10];

type Props = {
  senderName: string;
  /** Null until it was asked for: nothing is fetched, and no open is used, before the tap. */
  voice: { audio: string; durationMs: number } | null;
  loading: boolean;
  disabled: boolean;
  /** The first tap: ask the server for the voice. It plays as soon as it arrives. */
  onOpen: () => void;
  onEnd: () => void;
};

/**
 * MA3-322 (V6-9): a voice secret as a little keepsake. It plays only when the heart is tapped,
 * can be paused, and ends after one full play.
 */
export function VoiceKeepsake({ senderName, voice, loading, disabled, onOpen, onEnd }: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <View style={[styles.card, { backgroundColor: theme.surfaceSoft }]}>
      <View style={styles.hearts} accessibilityElementsHidden>
        <Icon name="heart" size={16} color={theme.coupleSoft} />
        <Icon name="heart" size={24} color={theme.couple} />
        <Icon name="heart" size={16} color={theme.coupleSoft} />
      </View>
      <AppText variant="title" accessibilityRole="header" style={styles.text}>
        {t('secret.voice.from', { name: senderName })}
      </AppText>
      {voice ? (
        <Player audio={voice.audio} durationMs={voice.durationMs} onEnd={onEnd} />
      ) : (
        <>
          <HeartButton
            label={t('secret.voice.play')}
            disabled={disabled || loading}
            beating={false}
            onPress={onOpen}
          >
            {loading ? (
              <ActivityIndicator color={theme.surface} />
            ) : (
              <Icon name="play" size={48} color={theme.surface} />
            )}
          </HeartButton>
          <Waveform progress={0} />
          <AppText variant="caption" color="textSecondary" style={styles.text}>
            {t(loading ? 'secret.opening' : 'secret.voice.tap')}
          </AppText>
        </>
      )}
    </View>
  );
}

/** The voice from memory. It is heard also on a silent phone: the person tapped for it. */
function Player({
  audio,
  durationMs,
  onEnd,
}: {
  audio: string;
  durationMs: number;
  onEnd: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const source = useMemo(() => ({ uri: voiceUri(audio) }), [audio]);
  const player = useAudioPlayer(source);
  const { didJustFinish, playing, currentTime } = useAudioPlayerStatus(player);
  // To the ear too. The screen going dark is not leaving the app, so the secret stays open.
  useEarpiece(player, playing);
  const ended = useRef(false);
  /** Set once the audio mode lets it be heard. */
  const ready = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => {
    let active = true;
    ready.current = setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(
      () => undefined,
    );
    void ready.current.then(() => {
      if (active) player.play();
    });
    return () => {
      active = false;
    };
  }, [player]);

  useEffect(() => {
    if (!didJustFinish || ended.current) return;
    ended.current = true;
    onEnd();
  }, [didJustFinish, onEnd]);

  const progress = durationMs > 0 ? Math.min(1, (currentTime * 1000) / durationMs) : 0;
  return (
    <>
      <HeartButton
        label={t(playing ? 'secret.voice.pause' : 'secret.voice.play')}
        disabled={false}
        beating={playing}
        onPress={() => (playing ? player.pause() : void ready.current.then(() => player.play()))}
      >
        <Icon name={playing ? 'pause' : 'play'} size={48} color={theme.surface} />
      </HeartButton>
      <Waveform progress={progress} />
      <AppText variant="caption" color="textSecondary" style={styles.text}>
        {`${clockText(currentTime * 1000)} / ${clockText(durationMs)}`}
      </AppText>
    </>
  );
}

/** The round rose button in two soft halos, which beat while it plays. */
function HeartButton({
  label,
  disabled,
  beating,
  onPress,
  children,
}: {
  label: string;
  disabled: boolean;
  beating: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  const theme = useTheme();
  const { policy } = useMotion();
  const [beat] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (!beating || !policy.transforms) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(beat, { toValue: 1.12, duration: 420, useNativeDriver: true }),
        Animated.timing(beat, { toValue: 1, duration: 420, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
      beat.setValue(1);
    };
  }, [beating, policy.transforms, beat]);

  return (
    <View style={styles.stage}>
      <Animated.View
        style={[styles.halo, { backgroundColor: theme.couple, transform: [{ scale: beat }] }]}
      />
      <View style={[styles.ring, { backgroundColor: theme.couple }]} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => {
          haptic.tap();
          onPress();
        }}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: theme.couple },
          (pressed || disabled) && styles.dim,
        ]}
      >
        {children}
      </Pressable>
    </View>
  );
}

/** The bars fill with rose as it is heard. Sound runs left to right in both languages. */
function Waveform({ progress }: { progress: number }) {
  const theme = useTheme();
  return (
    <View style={styles.bars} accessibilityElementsHidden>
      {BARS.map((height, index) => (
        <View
          key={index}
          style={[
            styles.bar,
            { height, backgroundColor: theme.coupleSoft },
            index / BARS.length < progress ? { backgroundColor: theme.couple } : styles.unheard,
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.four,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.xl + Spacing.two,
  },
  hearts: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  text: { textAlign: 'center' },
  stage: {
    width: BUTTON + 56,
    height: BUTTON + 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    position: 'absolute',
    width: BUTTON + 40,
    height: BUTTON + 40,
    borderRadius: (BUTTON + 40) / 2,
    opacity: 0.16,
  },
  ring: {
    position: 'absolute',
    width: BUTTON + 18,
    height: BUTTON + 18,
    borderRadius: (BUTTON + 18) / 2,
    opacity: 0.28,
  },
  button: {
    width: BUTTON,
    height: BUTTON,
    borderRadius: BUTTON / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dim: { opacity: 0.6 },
  bars: { direction: 'ltr', flexDirection: 'row', alignItems: 'center', gap: 5, height: 56 },
  bar: { width: 6, borderRadius: 3 },
  unheard: { opacity: 0.45 },
});
