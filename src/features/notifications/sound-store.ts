// The sounds chosen on THIS phone (V6-12). Each phone has its own choice, and it stays through a
// sign-out. A build without the native module always has the default sounds.
import AsyncStorage from '@react-native-async-storage/async-storage';

import { NotificationSound } from '../../../modules/notification-sound';

import { DEFAULT_SOUNDS, parseSounds, type SoundSettings } from './sounds';

const KEY = 'ma3an.notif.sounds';

export function canChooseSounds(): boolean {
  return NotificationSound !== null;
}

export async function loadSounds(): Promise<SoundSettings> {
  if (!NotificationSound) return DEFAULT_SOUNDS;
  try {
    return parseSounds(await AsyncStorage.getItem(KEY));
  } catch {
    return DEFAULT_SOUNDS;
  }
}

export async function saveSounds(settings: SoundSettings): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(settings));
}
