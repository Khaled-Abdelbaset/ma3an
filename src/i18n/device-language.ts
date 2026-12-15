import { DEFAULT_LANGUAGE, type Language } from './types';

/**
 * The phone's language, read without a native module. `Intl` is built into Hermes, so
 * `expo-localization` is not needed for this. Anything that is not English means Arabic (the
 * app's default); only an English phone starts in English.
 */
export function detectDeviceLanguage(): Language {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale ?? '';
    if (locale.toLowerCase().startsWith('en')) return 'en';
  } catch {
    // Intl missing or throwing: fall through to the default.
  }
  return DEFAULT_LANGUAGE;
}
