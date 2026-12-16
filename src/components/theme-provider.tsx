import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance, useColorScheme as useSystemScheme } from 'react-native';

import { ThemeContext, type ThemeContextValue } from '@/hooks/theme-context';
import {
  DEFAULT_THEME_PREFERENCE,
  THEME_STORAGE_KEY,
  nativeOverride,
  parseThemePreference,
  resolveScheme,
  type ThemePreference,
} from '@/lib/theme-preference';

/**
 * App-wide light / dark / follow-phone choice. The choice is saved on the device and also set
 * on `Appearance`, so React Native's own `useColorScheme`, dialogs and the status bar follow
 * it. Renders nothing until the saved value is read (the splash screen is still up), so the
 * app never flashes the wrong theme. Mount it above everything that uses colors.
 */
export function AppThemeProvider({ children }: { children: ReactNode }) {
  const system = useSystemScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>(DEFAULT_THEME_PREFERENCE);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((saved) => parseThemePreference(saved))
      .catch(() => DEFAULT_THEME_PREFERENCE)
      .then((loaded) => {
        if (!active) return;
        Appearance.setColorScheme(nativeOverride(loaded));
        setPreferenceState(loaded);
        setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const setPreference = useCallback(async (next: ThemePreference) => {
    // Apply first so the change is instant; a storage failure only loses it on the next start.
    Appearance.setColorScheme(nativeOverride(next));
    setPreferenceState(next);
    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Not saved: the choice still holds for this run.
    }
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ preference, scheme: resolveScheme(preference, system), setPreference }),
    [preference, system, setPreference],
  );

  if (!ready) return null;
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
