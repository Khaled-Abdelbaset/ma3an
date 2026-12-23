import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/ui';
import { FontFamily, Radius, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { signedStepLabel } from '@/lib/direction';

/** Tall enough to hit with a thumb without looking (one-handed use, #46). */
const HEIGHT = 60;

/**
 * One misbaha step key: only a signed number ("−1", "+10", "+100") in the app's digits, no icon
 * and no word, on a plain outlined key, so it reads as an action and not as a second counter.
 * The sign stays before the digits in Arabic too (`signedStepLabel`).
 */
export function MisbahaStepButton({
  delta,
  accessibilityLabel,
  disabled,
  onPress,
}: {
  delta: number;
  accessibilityLabel: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const { formatNumber } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      android_ripple={{ color: theme.backgroundSelected }}
      style={({ pressed }) => [
        styles.key,
        {
          borderColor: theme.border,
          backgroundColor: pressed ? theme.backgroundElement : theme.surface,
          opacity: disabled ? 0.4 : 1,
        },
      ]}
    >
      <AppText
        maxFontSizeMultiplier={1.3}
        numberOfLines={1}
        style={[styles.label, { color: theme.primaryText }]}
      >
        {signedStepLabel(delta, formatNumber)}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  key: {
    flex: 1,
    height: HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.two,
    overflow: 'hidden',
  },
  label: {
    fontFamily: FontFamily.bold,
    fontSize: Typography.title.fontSize,
    lineHeight: Typography.title.lineHeight,
  },
});
