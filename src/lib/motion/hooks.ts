import { useCallback, useEffect, useMemo, useState } from 'react';
import { Animated, Easing } from 'react-native';

import { useReducedMotion } from '@/hooks/use-reduced-motion';

import { motionPolicy, resolveDuration, type MotionPolicy } from './reduced';
import { easing, motion, spring, type EasingName } from './tokens';

/** An `Easing` function for a named token. */
export function easingFor(name: EasingName) {
  const [x1, y1, x2, y2] = easing[name];
  return Easing.bezier(x1, y1, x2, y2);
}

/**
 * The reduced-motion aware entry point: `reduced`, what the effect may do (`policy`) and a
 * `duration()` that shortens to a quick fade when the phone asks for less motion.
 */
export function useMotion() {
  const reduced = useReducedMotion();
  const policy: MotionPolicy = useMemo(() => motionPolicy(reduced), [reduced]);
  const duration = useCallback((ms: number) => resolveDuration(ms, reduced), [reduced]);
  return { reduced, policy, duration };
}

/**
 * Press feedback: the element dips to `to` while a finger is down and springs back.
 * Spread on a Pressable: `<Pressable onPressIn={p.onPressIn} onPressOut={p.onPressOut}>` and put
 * `p.style` on an `Animated.View` inside. Does nothing under reduced motion.
 */
export function usePressScale(to = 0.96) {
  const { policy } = useMotion();
  const [scale] = useState(() => new Animated.Value(1));

  const run = useCallback(
    (toValue: number) => {
      if (!policy.transforms) return;
      Animated.spring(scale, { toValue, ...spring.soft, useNativeDriver: true }).start();
    },
    [policy.transforms, scale],
  );
  const onPressIn = useCallback(() => run(to), [run, to]);
  const onPressOut = useCallback(() => run(1), [run]);
  const style = useMemo(() => ({ transform: [{ scale }] }), [scale]);
  return { scale, style, onPressIn, onPressOut };
}

export type FadeInOptions = {
  delay?: number;
  duration?: number;
  /** Start this many dp lower and rise into place. Ignored under reduced motion (fade only). */
  rise?: number;
  /** Set false to wait (for data); the fade runs when it becomes true. Default true. */
  when?: boolean;
};

/** Fades (and optionally rises) on mount. Under reduced motion it is a short fade with no rise. */
export function useFadeIn({
  delay = 0,
  duration = motion.base,
  rise = 0,
  when = true,
}: FadeInOptions = {}) {
  const { reduced, duration: resolve } = useMotion();
  const [opacity] = useState(() => new Animated.Value(0));
  const [lift] = useState(() => new Animated.Value(rise));
  const ms = resolve(duration);

  useEffect(() => {
    if (!when) return;
    const ease = easingFor('enter');
    const animation = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        delay: reduced ? 0 : delay,
        duration: ms,
        easing: ease,
        useNativeDriver: true,
      }),
      Animated.timing(lift, {
        toValue: 0,
        delay: reduced ? 0 : delay,
        duration: ms,
        easing: ease,
        useNativeDriver: true,
      }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [when, reduced, delay, ms, opacity, lift]);

  return useMemo(
    () => ({ opacity, transform: [{ translateY: reduced ? 0 : lift }] }),
    [opacity, lift, reduced],
  );
}

export type PulseOptions = {
  /** Peak scale. Default 1.06. */
  scale?: number;
  /** One full beat, in ms. Default `motion.celebrate` shortened to a calm 1200. */
  period?: number;
  /** Set false to hold still. Default true. */
  active?: boolean;
};

/** A gentle looping beat (scale up and back). Still under reduced motion, and stops on unmount. */
export function usePulse({ scale = 1.06, period = 1200, active = true }: PulseOptions = {}) {
  const { policy } = useMotion();
  const [value] = useState(() => new Animated.Value(1));
  const running = active && policy.loops;

  useEffect(() => {
    if (!running) {
      value.setValue(1);
      return;
    }
    const ease = easingFor('standard');
    const half = period / 2;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(value, {
          toValue: scale,
          duration: half,
          easing: ease,
          useNativeDriver: true,
        }),
        Animated.timing(value, { toValue: 1, duration: half, easing: ease, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [running, scale, period, value]);

  return useMemo(() => ({ transform: [{ scale: value }] }), [value]);
}
