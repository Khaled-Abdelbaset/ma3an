import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  Pressable,
  StyleSheet,
  View,
  type ImageSourcePropType,
} from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { haptic, useMotion } from '@/lib/motion';

const HOLD_MS = 800;
export const SEAL_SIZE = 96;
const SIZE = SEAL_SIZE;

export type WaxSealProps = {
  /** The picture of the wax. */
  source: ImageSourcePropType;
  /** What a screen reader says: what holding it does. */
  label: string;
  disabled?: boolean;
  loading?: boolean;
  onDone: () => void;
};

/**
 * A wax seal, pressed and held. Letting go early does nothing. A screen reader's double tap acts
 * at once.
 */
export function WaxSeal({
  source,
  label,
  disabled = false,
  loading = false,
  onDone,
}: WaxSealProps) {
  const theme = useTheme();
  const { policy } = useMotion();
  const [fill] = useState(() => new Animated.Value(0));
  const [press] = useState(() => new Animated.Value(1));
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const inactive = disabled || loading;

  function sink(toValue: number, duration: number) {
    Animated.timing(press, { toValue, duration, useNativeDriver: true }).start();
  }

  function cancel() {
    clearTimeout(timer.current);
    fill.stopAnimation();
    fill.setValue(0);
    if (policy.transforms) sink(1, 150);
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  function start() {
    haptic.tap();
    if (policy.transforms) {
      Animated.timing(fill, { toValue: 1, duration: HOLD_MS, useNativeDriver: true }).start();
      sink(0.9, HOLD_MS);
    }
    timer.current = setTimeout(() => {
      haptic.heavy();
      onDone();
    }, HOLD_MS);
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={() => (inactive ? undefined : onDone())}
      disabled={inactive}
      onPressIn={start}
      onPressOut={cancel}
      style={[styles.seal, disabled && styles.off]}
    >
      {/* A soft halo where a ring used to be. */}
      <View style={[styles.halo, { backgroundColor: theme.couple }]} />
      <Animated.View style={{ transform: [{ scale: press }] }}>
        <Image source={source} style={styles.wax} fadeDuration={0} />
      </Animated.View>
      {/* Warms the wax while it is held. */}
      <Animated.View
        pointerEvents="none"
        style={[styles.fill, { backgroundColor: theme.coupleSoft, transform: [{ scale: fill }] }]}
      />
      {loading ? <ActivityIndicator style={styles.busy} color={theme.onPrimary} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  seal: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: { ...StyleSheet.absoluteFill, borderRadius: SIZE / 2, opacity: 0.28 },
  wax: { width: SIZE - 8, height: SIZE - 8 },
  fill: {
    position: 'absolute',
    width: SIZE - 24,
    height: SIZE - 24,
    borderRadius: (SIZE - 24) / 2,
    opacity: 0.45,
  },
  busy: { position: 'absolute' },
  off: { opacity: 0.4 },
});
