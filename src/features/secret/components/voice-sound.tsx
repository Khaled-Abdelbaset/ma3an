import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useMotion } from '@/lib/motion';

import { voiceUri } from '../logic';

/** Past the note's length with no end heard: give up waiting. */
const SPARE_MS = 5000;
const BARS = [14, 26, 40, 22, 34, 48, 30, 20, 38, 24, 12];

type Props = {
  audio: string;
  durationMs: number;
  /** Waits this long first, so it does not talk over the chime. */
  delayMs?: number;
  onEnd: () => void;
};

/**
 * Plays a voice note once, from memory, as soon as it is mounted, and stops when it is unmounted.
 * It is heard also on a silent phone: the person asked for it, and it cannot be played twice.
 */
export function VoiceSound({ audio, durationMs, delayMs = 0, onEnd }: Props) {
  const theme = useTheme();
  const { policy } = useMotion();
  const source = useMemo(() => ({ uri: voiceUri(audio) }), [audio]);
  const player = useAudioPlayer(source);
  const { didJustFinish, playing } = useAudioPlayerStatus(player);
  const [pulse] = useState(() => new Animated.Value(0.5));
  const end = useRef(onEnd);
  const ended = useRef(false);

  useEffect(() => {
    end.current = onEnd;
  }, [onEnd]);

  useEffect(() => {
    let active = true;
    const start = setTimeout(() => {
      setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false })
        .catch(() => undefined)
        .then(() => {
          if (active) player.play();
        });
    }, delayMs);
    const giveUp = setTimeout(() => end.current(), delayMs + durationMs + SPARE_MS);
    return () => {
      active = false;
      clearTimeout(start);
      clearTimeout(giveUp);
    };
  }, [player, delayMs, durationMs]);

  useEffect(() => {
    if (!didJustFinish || ended.current) return;
    ended.current = true;
    end.current();
  }, [didJustFinish]);

  useEffect(() => {
    if (!playing || !policy.transforms) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 320, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.5, duration: 320, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [playing, policy.transforms, pulse]);

  return (
    <View style={styles.box}>
      <Icon name="microphone" size={40} color={theme.couple} />
      <View style={styles.bars} accessibilityElementsHidden>
        {BARS.map((height, index) => (
          <Animated.View
            key={index}
            style={[
              styles.bar,
              {
                height,
                backgroundColor: theme.couple,
                transform: [{ scaleY: index % 2 ? pulse : Animated.subtract(1.5, pulse) }],
              },
            ]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: Spacing.three },
  bars: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, height: 56 },
  bar: { width: 6, borderRadius: 3 },
});
