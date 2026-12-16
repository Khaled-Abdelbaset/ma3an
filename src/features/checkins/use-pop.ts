import { useCallback, useState } from 'react';
import { Animated } from 'react-native';

import { Motion } from '@/constants/theme';

import { useReducedMotion } from '@/hooks/use-reduced-motion';

/**
 * A scale value for "tactile" feedback with the built-in Animated API (no native module):
 * `press` dips while a finger is down, `pop` is a quick overshoot after a state change.
 * Both do nothing when the phone asks for reduced motion.
 */
export function usePop(popTo = 1.15, pressTo = 0.94) {
  const reduced = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));

  const pressIn = useCallback(() => {
    if (reduced) return;
    Animated.timing(scale, {
      toValue: pressTo,
      duration: Motion.fast,
      useNativeDriver: true,
    }).start();
  }, [reduced, scale, pressTo]);

  const pressOut = useCallback(() => {
    if (reduced) return;
    Animated.spring(scale, {
      toValue: 1,
      friction: 5,
      tension: 160,
      useNativeDriver: true,
    }).start();
  }, [reduced, scale]);

  const pop = useCallback(() => {
    if (reduced) return;
    scale.stopAnimation();
    Animated.sequence([
      Animated.timing(scale, { toValue: popTo, duration: Motion.fast, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 4, tension: 140, useNativeDriver: true }),
    ]).start();
  }, [reduced, scale, popTo]);

  return { scale, pressIn, pressOut, pop, reduced };
}
