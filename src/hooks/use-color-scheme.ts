import { useThemePreference } from '@/hooks/theme-context';
import type { Scheme } from '@/lib/theme-preference';

/** The scheme being drawn: the saved Light / Dark choice, or the phone's when it follows. */
export function useColorScheme(): Scheme {
  return useThemePreference().scheme;
}
