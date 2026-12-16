import {
  DEFAULT_THEME_PREFERENCE,
  isThemePreference,
  nativeOverride,
  parseThemePreference,
  resolveScheme,
} from './theme-preference';

describe('theme preference', () => {
  it('follows the phone by default', () => {
    expect(DEFAULT_THEME_PREFERENCE).toBe('system');
  });

  it('accepts only the three known values', () => {
    expect(isThemePreference('light')).toBe(true);
    expect(isThemePreference('dark')).toBe(true);
    expect(isThemePreference('system')).toBe(true);
    expect(isThemePreference('auto')).toBe(false);
    expect(isThemePreference(null)).toBe(false);
  });

  it('falls back to "system" for a missing or unknown stored value', () => {
    expect(parseThemePreference(null)).toBe('system');
    expect(parseThemePreference('purple')).toBe('system');
    expect(parseThemePreference('dark')).toBe('dark');
  });

  it('an explicit choice wins over the phone', () => {
    expect(resolveScheme('light', 'dark')).toBe('light');
    expect(resolveScheme('dark', 'light')).toBe('dark');
  });

  it('system follows the phone, light when the phone has none', () => {
    expect(resolveScheme('system', 'dark')).toBe('dark');
    expect(resolveScheme('system', 'light')).toBe('light');
    expect(resolveScheme('system', null)).toBe('light');
    expect(resolveScheme('system', undefined)).toBe('light');
  });

  it('only "system" hands control back to the phone', () => {
    expect(nativeOverride('system')).toBe('unspecified');
    expect(nativeOverride('dark')).toBe('dark');
  });
});
