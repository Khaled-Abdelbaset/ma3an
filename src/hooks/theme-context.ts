import { createContext, useContext } from 'react';
import { useColorScheme as useSystemScheme } from 'react-native';

import type { ThemeColors } from '@/constants/theme';
import {
  DEFAULT_THEME_PREFERENCE,
  resolveScheme,
  type Scheme,
  type ThemePreference,
} from '@/lib/theme-preference';

export type ThemeContextValue = {
  preference: ThemePreference;
  /** The scheme actually drawn. */
  scheme: Scheme;
  setPreference: (preference: ThemePreference) => Promise<void>;
};

/** Kept apart from the provider so reading the theme never pulls in storage (and tests stay light). */
export const ThemeContext = createContext<ThemeContextValue | null>(null);

/**
 * Colours laid over the theme for one part of the app: the mood of the Room (MA3-10). Null
 * anywhere else.
 */
export const ThemeTintContext = createContext<Partial<ThemeColors> | null>(null);

/** The theme choice and the scheme being drawn. Outside the provider it follows the phone. */
export function useThemePreference(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  const system = useSystemScheme();
  if (ctx) return ctx;
  return {
    preference: DEFAULT_THEME_PREFERENCE,
    scheme: resolveScheme(DEFAULT_THEME_PREFERENCE, system),
    setPreference: async () => {},
  };
}
