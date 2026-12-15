import { Text, type TextProps } from 'react-native';

import { Typography, type TextVariant, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type AppTextProps = TextProps & {
  variant?: TextVariant;
  color?: ThemeColor;
};

/** Brand text. Never set fontWeight on it: the weight comes from the variant's font file. */
export function AppText({ variant = 'body', color = 'text', style, ...rest }: AppTextProps) {
  const theme = useTheme();
  return <Text style={[Typography[variant], { color: theme[color] }, style]} {...rest} />;
}
