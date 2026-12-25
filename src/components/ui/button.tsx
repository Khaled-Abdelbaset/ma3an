import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Radius, Sizes, Spacing, Typography, hitSlopFor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './text';
import { Icon, type IconName } from './icon';
import { useSoftTone } from './soft';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'dangerText';

export type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  /** `md` is 40dp (48dp touch area); `lg` is 48dp, for the one main action of a screen. */
  size?: 'md' | 'lg';
  icon?: IconName;
  /** Custom element before the title (for example a brand logo). Shown instead of `icon`. */
  leading?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  /** Overrides the spoken label; defaults to the title. */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

/** The app's button: six variants, two sizes, a loading state that disables and announces busy. */
export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  leading,
  loading = false,
  disabled = false,
  fullWidth = false,
  accessibilityLabel,
  style,
}: ButtonProps) {
  const theme = useTheme();
  const tone = useSoftTone();
  const inactive = disabled || loading;

  const softPalette = {
    primary: { bg: theme.blush, fg: theme.onBlush, border: 'transparent' },
    secondary: { bg: theme.surfaceSoft, fg: theme.text, border: 'transparent' },
    outline: { bg: theme.pill, fg: theme.onBlush, border: 'transparent' },
    ghost: { bg: 'transparent', fg: theme.onBlush, border: 'transparent' },
    danger: { bg: theme.errorSoft, fg: theme.error, border: 'transparent' },
    dangerText: { bg: 'transparent', fg: theme.error, border: 'transparent' },
  }[variant];
  const strong = {
    primary: { bg: theme.primary, fg: theme.onPrimary, border: theme.primary },
    secondary: { bg: theme.primarySoft, fg: theme.primaryText, border: theme.primarySoft },
    outline: { bg: 'transparent', fg: theme.primaryText, border: theme.border },
    ghost: { bg: 'transparent', fg: theme.primaryText, border: 'transparent' },
    danger: { bg: theme.errorSoft, fg: theme.error, border: theme.errorSoft },
    dangerText: { bg: 'transparent', fg: theme.error, border: 'transparent' },
  }[variant];
  // Outside the Room the colours stay; an outlined button becomes a gentle fill.
  const teal = variant === 'outline' ? { ...strong, bg: theme.surfaceSoft } : strong;
  const palette = tone === 'rose' ? softPalette : tone === 'teal' ? teal : strong;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      hitSlop={hitSlopFor(size === 'lg' ? Sizes.buttonPrimary : Sizes.button)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: inactive, busy: loading }}
      android_ripple={{ color: theme.backgroundSelected }}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight: size === 'lg' ? Sizes.buttonPrimary : Sizes.button,
          backgroundColor: palette.bg,
          borderColor: palette.border,
          opacity: disabled ? 0.45 : pressed ? 0.85 : 1,
        },
        tone !== null && styles.soft,
        fullWidth && styles.full,
        style,
      ]}
    >
      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator color={palette.fg} />
        ) : (
          <>
            {leading ?? (icon ? <Icon name={icon} size={20} color={palette.fg} /> : null)}
            <AppText
              variant="label"
              style={{ color: palette.fg, fontSize: Typography.bodyStrong.fontSize }}
            >
              {title}
            </AppText>
          </>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    justifyContent: 'center',
    alignSelf: 'flex-start',
    overflow: 'hidden',
  },
  soft: { borderRadius: Radius.pill, borderWidth: 0 },
  full: { alignSelf: 'stretch' },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
});
