/** Pure logic for the Light / Dark / Follow phone setting (storage and React live elsewhere). */

export const THEME_PREFERENCES = ['system', 'light', 'dark'] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];
export type Scheme = 'light' | 'dark';

/** Follow the phone until the person chooses. */
export const DEFAULT_THEME_PREFERENCE: ThemePreference = 'system';

export const THEME_STORAGE_KEY = 'ma3an.theme';

export function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === 'string' && (THEME_PREFERENCES as readonly string[]).includes(value);
}

/** A stored value that is missing or unknown means "follow the phone". */
export function parseThemePreference(value: unknown): ThemePreference {
  return isThemePreference(value) ? value : DEFAULT_THEME_PREFERENCE;
}

/** The scheme to draw: the choice, or the phone's scheme (light when the phone has none). */
export function resolveScheme(
  preference: ThemePreference,
  system: string | null | undefined,
): Scheme {
  if (preference === 'light' || preference === 'dark') return preference;
  return system === 'dark' ? 'dark' : 'light';
}

/** What to hand to `Appearance.setColorScheme`: 'unspecified' gives control back to the phone. */
export function nativeOverride(preference: ThemePreference): Scheme | 'unspecified' {
  return preference === 'system' ? 'unspecified' : preference;
}
