import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useContext, type ReactNode } from 'react';

import { elevation, Radius, Spacing } from '@/constants/theme';
import { spaceAccent } from '@/lib/space-accent';
import type { SpaceType } from '@/features/spaces/types';
import { useTheme } from '@/hooks/use-theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

import { SOFT_RADIUS, WarmContext, useSoftTone } from './soft';
import { useWarm } from './warm';

export type CardProps = {
  children: ReactNode;
  variant?: 'elevated' | 'outlined' | 'soft';
  /** Makes the whole card tappable. Then give it a label for screen readers. */
  /** Tints the card with a space type's soft accent (couple rose, group gold, personal blue). */
  accent?: SpaceType;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

/** A rounded surface that groups content; tappable when `onPress` is given, tinted by `accent`. */
export function Card({
  children,
  variant = 'elevated',
  accent,
  onPress,
  accessibilityLabel,
  style,
}: CardProps) {
  const theme = useTheme();
  const tone = useSoftTone();
  const inWarm = useContext(WarmContext);
  const warm = useWarm();
  const dark = useColorScheme() === 'dark';

  const base: ViewStyle = {
    backgroundColor: accent
      ? spaceAccent(accent, theme).soft
      : variant === 'soft'
        ? theme.surfaceSoft
        : theme.surface,
    borderColor: theme.border,
    // In dark mode shadows disappear, so elevated cards get a hairline border instead.
    borderWidth: variant === 'outlined' || (variant === 'elevated' && dark) ? 1 : 0,
    ...(variant === 'elevated' ? elevation('low', dark) : null),
    ...(tone ? { borderWidth: 0, borderRadius: SOFT_RADIUS, padding: Spacing.three } : null),
    ...(tone === 'teal' ? { elevation: 0, shadowOpacity: 0 } : null),
    ...(inWarm && !accent ? { backgroundColor: warm.card, elevation: 0, shadowOpacity: 0 } : null),
  };

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [styles.card, base, pressed && { opacity: 0.9 }, style]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={[styles.card, base, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.lg, padding: Spacing.snug },
});
