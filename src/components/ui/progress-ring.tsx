import { memo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export type ProgressRingProps = {
  /** 0 to 1. Values outside are clamped. */
  progress: number;
  size?: number;
  strokeWidth?: number;
  /** Color of the filled part. Defaults to the brand primary. */
  color?: string;
  /** Color of the unfilled part. Defaults to the theme's selected-background tone. */
  trackColor?: string;
  /** Shown in the middle, e.g. a count or a check icon. */
  children?: ReactNode;
  accessibilityLabel?: string;
};

const SEGMENTS = 72;

/**
 * A ring built from 72 small bars rotated around the center, so it needs no native
 * module (react-native-svg is not installed) and has no left/right geometry to mirror.
 * It fills clockwise on every device. Resolution is 1/72 (about 1.4%), fine at 40 to 160dp.
 */
export const ProgressRing = memo(function ProgressRing({
  progress,
  size = 72,
  strokeWidth = 8,
  color,
  trackColor,
  children,
  accessibilityLabel,
}: ProgressRingProps) {
  const theme = useTheme();
  const clamped = Math.min(1, Math.max(0, progress));
  const filled = Math.round(clamped * SEGMENTS);
  const fill = color ?? theme.primary;
  // A little longer than the arc step so neighbors overlap and leave no hairline gaps.
  const barLength = (Math.PI * size) / SEGMENTS + 1.5;

  const bars = [];
  for (let i = 0; i < SEGMENTS; i++) {
    bars.push(
      <View
        key={i}
        style={[
          StyleSheet.absoluteFill,
          styles.arm,
          { transform: [{ rotate: `${(360 / SEGMENTS) * i}deg` }] },
        ]}
      >
        <View
          style={{
            width: strokeWidth,
            height: barLength,
            backgroundColor: i < filled ? fill : (trackColor ?? theme.backgroundSelected),
          }}
        />
      </View>,
    );
  }

  return (
    <View
      style={{ width: size, height: size }}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
    >
      {bars}
      <View style={[StyleSheet.absoluteFill, styles.center]}>{children}</View>
    </View>
  );
});

const styles = StyleSheet.create({
  arm: { alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
});
