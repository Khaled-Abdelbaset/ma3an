export type HapticKind = 'tap' | 'success' | 'heavy' | 'warning';

/**
 * Vibration patterns (ms, `Vibration.vibrate` style) used when `expo-haptics` is not in the
 * installed build. They are the misbaha's original patterns, so an old dev build feels the same.
 */
export const FALLBACK_PATTERNS: Record<HapticKind, number | number[]> = {
  tap: 12,
  heavy: 70,
  success: [0, 120, 80, 220],
  warning: [0, 40, 60, 40],
};
