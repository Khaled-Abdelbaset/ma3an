import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { useMotion } from '@/lib/motion';

import type { Origin } from '../logic';

/** Wide enough for one piece, which is centred on the point the burst starts at. */
const ROOM = 40;

/** Where each piece flies to, from the point they start at. */
const WAYS = [
  [-60, -70],
  [-28, -105],
  [6, -80],
  [34, -110],
  [62, -66],
] as const;

/**
 * A small burst after a reaction is picked: the emoji picked, or hearts when none is given (an
 * opened letter). Nothing with reduced motion.
 */
export function HeartBurst({
  emoji,
  at,
  onDone,
}: {
  emoji?: string;
  /** Where they fly from; without it, the bottom middle of the parent. */
  at?: Origin;
  onDone: () => void;
}) {
  const theme = useTheme();
  const { policy } = useMotion();
  const [fly] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!policy.transforms) return onDone();
    const animation = Animated.timing(fly, {
      toValue: 1,
      duration: 800,
      useNativeDriver: true,
    });
    animation.start(({ finished }) => finished && onDone());
    return () => animation.stop();
  }, [fly, policy.transforms, onDone]);

  if (!policy.transforms) return null;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={at ? [styles.from, { top: at.top, start: at.start - ROOM / 2 }] : styles.burst}
    >
      {WAYS.map(([x, y]) => (
        <Animated.View
          key={x}
          style={[
            styles.piece,
            {
              opacity: fly.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] }),
              transform: [
                { translateX: fly.interpolate({ inputRange: [0, 1], outputRange: [0, x] }) },
                { translateY: fly.interpolate({ inputRange: [0, 1], outputRange: [0, y] }) },
              ],
            },
          ]}
        >
          {emoji ? (
            // The same size as the heart, whatever the phone's font size.
            <AppText allowFontScaling={false} style={styles.emoji}>
              {emoji}
            </AppText>
          ) : (
            <Icon name="heart" size={18} color={theme.couple} />
          )}
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  burst: { position: 'absolute', bottom: 24, start: 0, end: 0, alignItems: 'center' },
  from: { position: 'absolute', width: ROOM, height: 0, alignItems: 'center' },
  piece: { position: 'absolute', bottom: 0 },
  emoji: { fontSize: 18, lineHeight: 24 },
});
