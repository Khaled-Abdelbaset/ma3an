import { useEffect, useState } from 'react';
import {
  Animated,
  StyleSheet,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Radius } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

export type SkeletonProps = {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
};

/** One full pulse (to `border` and back) takes 1.2 seconds. */
const PULSE_HALF_MS = 600;

/**
 * Placeholder for content that is loading: a 1.2s pulse between `surfaceSoft` and `border`.
 * Static under reduced motion. Hidden from screen readers. Give it the size of the real content
 * (or use the shaped skeletons in `skeletons.tsx`) so nothing jumps when the data arrives.
 */
export function Skeleton({
  width = '100%',
  height = 16,
  radius = Radius.sm,
  style,
}: SkeletonProps) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const [pulse] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduced) {
      pulse.setValue(0.5);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: PULSE_HALF_MS, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: PULSE_HALF_MS, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reduced]);

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.base,
        { width, height, borderRadius: radius, backgroundColor: theme.surfaceSoft },
        style,
      ]}
    >
      <Animated.View
        style={[StyleSheet.absoluteFill, { backgroundColor: theme.border, opacity: pulse }]}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({ base: { overflow: 'hidden' } });
