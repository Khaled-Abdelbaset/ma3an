import { useLayoutEffect, useState, type ReactNode } from 'react';
import { Animated, StyleSheet } from 'react-native';

import { MoodColors } from '@/constants/mood-colors';
import type { ThemeColors } from '@/constants/theme';
import { ThemeTintContext } from '@/hooks/theme-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { motion, useMotion } from '@/lib/motion';

import { moodOf } from '../logic';
import { useStatuses } from '../use-statuses';

/**
 * MA3-10 (MO1): the Room takes on the mood of the latest status. Everything inside reads the
 * mood's colours through useTheme(); the ground behind it fades from one mood to the next (a
 * short fade when the phone asks for less motion). Only the Room uses this: Tasks never changes.
 * A chat theme we chose (`theme`) takes the mood's place.
 */
export function RoomMood({
  spaceId,
  theme,
  children,
}: {
  spaceId: string;
  theme?: Partial<ThemeColors> | null;
  children: ReactNode;
}) {
  const { rows, now } = useStatuses(spaceId);
  const mood = moodOf(rows, now);
  const scheme = useColorScheme();
  const tint = theme ?? (mood ? MoodColors[mood][scheme] : null);
  return (
    <ThemeTintContext.Provider value={tint}>
      <Ground>{children}</Ground>
    </ThemeTintContext.Provider>
  );
}

function Ground({ children }: { children: ReactNode }) {
  const { background } = useTheme();
  const { duration } = useMotion();
  const ms = duration(motion.slow);
  const [progress] = useState(() => new Animated.Value(1));
  const [fade, setFade] = useState({ from: background, to: background });
  if (fade.to !== background) setFade({ from: fade.to, to: background });

  // Before the frame is drawn, so the new colour never flashes ahead of the fade.
  useLayoutEffect(() => {
    if (fade.from === fade.to) return;
    progress.setValue(0);
    const run = Animated.timing(progress, {
      toValue: 1,
      duration: ms,
      // Colours cannot run on the native driver.
      useNativeDriver: false,
    });
    run.start();
    return () => run.stop();
  }, [fade, ms, progress]);

  const backgroundColor = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [fade.from, fade.to],
  });
  return <Animated.View style={[styles.flex, { backgroundColor }]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({ flex: { flex: 1 } });
