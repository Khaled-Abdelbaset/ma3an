/**
 * Learn more about light and dark modes:
 * https://docs.expo.dev/guides/color-schemes/
 */

import { useContext, useMemo } from 'react';

import { Colors, type ThemeColors } from '@/constants/theme';
import { ThemeTintContext } from '@/hooks/theme-context';
import { useColorScheme } from '@/hooks/use-color-scheme';

export function useTheme(): ThemeColors {
  const tint = useContext(ThemeTintContext);
  const scheme = useColorScheme();
  const theme = scheme === 'dark' ? 'dark' : 'light';

  return useMemo(() => (tint ? { ...Colors[theme], ...tint } : Colors[theme]), [theme, tint]);
}
