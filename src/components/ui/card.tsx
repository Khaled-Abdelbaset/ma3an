import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { ReactNode } from 'react';

import { elevation, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

export type CardProps = {
  children: ReactNode;
  variant?: 'elevated' | 'outlined' | 'soft';
  /** Makes the whole card tappable. Then give it a label for screen readers. */
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

export function Card({
  children,
  variant = 'elevated',
  onPress,
  accessibilityLabel,
  style,
}: CardProps) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';

  const base: ViewStyle = {
    backgroundColor: variant === 'soft' ? theme.backgroundElement : theme.surface,
    borderColor: theme.border,
    // In dark mode shadows disappear, so elevated cards get a hairline border instead.
    borderWidth: variant === 'outlined' || (variant === 'elevated' && dark) ? 1 : 0,
    ...(variant === 'elevated' ? elevation('low', dark) : null),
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
  card: { borderRadius: Radius.lg, padding: Spacing.three },
});
