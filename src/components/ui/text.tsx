import { Text, type TextProps } from 'react-native';

import { typeStyle, type TextVariant, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { getLanguage } from '@/i18n';

export type AppTextProps = TextProps & {
  variant?: TextVariant;
  color?: ThemeColor;
};

/** Large headings grow less with the phone's font size, so they do not break layouts. */
const LARGE: ReadonlySet<TextVariant> = new Set(['display', 'title']);

/**
 * Brand text. Never set fontWeight on it: the weight comes from the variant's font file.
 * Line height follows the language (taller for Arabic, see `typeStyle`).
 * Font scaling is capped (1.3x for display and title, 1.6x elsewhere); pass
 * `maxFontSizeMultiplier` to override.
 */
export function AppText({ variant = 'body', color = 'text', style, ...rest }: AppTextProps) {
  const theme = useTheme();
  return (
    <Text
      maxFontSizeMultiplier={LARGE.has(variant) ? 1.3 : 1.6}
      style={[typeStyle(variant, getLanguage()), { color: theme[color] }, style]}
      {...rest}
    />
  );
}
