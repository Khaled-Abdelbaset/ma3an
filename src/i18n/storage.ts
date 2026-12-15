import AsyncStorage from '@react-native-async-storage/async-storage';

import { detectDeviceLanguage } from './device-language';
import { LANGUAGES, type Language } from './types';

const KEY = 'ma3an.language';

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value);
}

/** The saved choice, else the phone's language (English phones start in English, all others in Arabic). */
export async function loadLanguage(): Promise<Language> {
  try {
    const saved = await AsyncStorage.getItem(KEY);
    if (isLanguage(saved)) return saved;
  } catch {
    // Storage unreadable: use the phone language.
  }
  return detectDeviceLanguage();
}

export async function saveLanguage(language: Language): Promise<void> {
  await AsyncStorage.setItem(KEY, language);
}
