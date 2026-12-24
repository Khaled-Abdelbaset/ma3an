import { useEffect, useState } from 'react';
import { Animated } from 'react-native';

import { useReducedMotion } from '@/hooks/use-reduced-motion';

/**
 * A heartbeat as a scale: two quick beats and a rest, over and over, on the native driver so it
 * never gets in the way of drawing. Still when the phone asks for less motion.
 */
export function useBeat(peak = 1.22, rest = 900, delay = 0): Animated.Value {
  const reduced = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (reduced) return;
    const to = (toValue: number) =>
      Animated.timing(scale, { toValue, duration: 160, useNativeDriver: true });
    const beat = Animated.loop(
      Animated.sequence([to(peak), to(1), to(1 + (peak - 1) * 0.6), to(1), Animated.delay(rest)]),
    );
    const start = setTimeout(() => beat.start(), delay);
    return () => {
      clearTimeout(start);
      beat.stop();
      scale.setValue(1);
    };
  }, [reduced, scale, peak, rest, delay]);

  return scale;
}
