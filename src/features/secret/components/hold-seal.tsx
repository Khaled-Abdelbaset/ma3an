import { useEffect, useRef, useState } from 'react';
import { Animated, Image, Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { haptic, useMotion } from '@/lib/motion';

import { ENVELOPE_ART } from './envelope-art';

const HOLD_MS = 800;
export const SEAL_SIZE = 96;
const SIZE = SEAL_SIZE;

/**
 * MA3-11 (MO6): the wax seal, pressed and held to break it. Letting go early does nothing. A
 * screen reader's double tap opens too, and the screen also has a plain button.
 */
export function HoldSeal({ disabled, onOpen }: { disabled: boolean; onOpen: () => void }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { policy } = useMotion();
  const [fill] = useState(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  function cancel() {
    clearTimeout(timer.current);
    fill.stopAnimation();
    fill.setValue(0);
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  function start() {
    haptic.tap();
    if (policy.transforms) {
      Animated.timing(fill, { toValue: 1, duration: HOLD_MS, useNativeDriver: true }).start();
    }
    timer.current = setTimeout(() => {
      haptic.heavy();
      onOpen();
    }, HOLD_MS);
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('secret.hold')}
      accessibilityState={{ disabled }}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={() => (disabled ? undefined : onOpen())}
      disabled={disabled}
      onPressIn={start}
      onPressOut={cancel}
      style={[styles.seal, disabled && styles.off]}
    >
      {/* A soft halo where a ring used to be. */}
      <View style={[styles.halo, { backgroundColor: theme.couple }]} />
      <Image source={ENVELOPE_ART.seal} style={styles.wax} fadeDuration={0} />
      {/* Warms the wax while it is held. */}
      <Animated.View
        pointerEvents="none"
        style={[styles.fill, { backgroundColor: theme.coupleSoft, transform: [{ scale: fill }] }]}
      />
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
  off: { opacity: 0.4 },
});
