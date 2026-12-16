import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  parseTimeFormat,
  setTimeFormatPreference,
  TIME_FORMAT_STORAGE_KEY,
  type TimeFormatPreference,
} from '@/lib/time-format';

/** Reads the saved 12h/24h choice into the in-memory state. Unreadable storage means "phone". */
export async function loadTimeFormat(): Promise<void> {
  try {
    setTimeFormatPreference(parseTimeFormat(await AsyncStorage.getItem(TIME_FORMAT_STORAGE_KEY)));
  } catch {
    // Keep following the phone.
  }
}

/** Applies the choice at once and saves it on this phone. */
export async function saveTimeFormat(next: TimeFormatPreference): Promise<void> {
  setTimeFormatPreference(next);
  try {
    await AsyncStorage.setItem(TIME_FORMAT_STORAGE_KEY, next);
  } catch {
    // The choice still applies until the app closes.
  }
}
