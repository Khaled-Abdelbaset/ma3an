import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Device from 'expo-device';

import { savePushSounds } from '@/features/notifications/api';
import type { SoundTags } from '@/features/notifications/channels';
import { loadSounds } from '@/features/notifications/sound-store';
import { soundTags } from '@/features/notifications/sounds';
import { getLanguage } from '@/i18n';
import { loadNotifications } from '@/features/reminders/notifications';
import { supabase } from '@/lib/supabase';

const TOKEN_KEY = 'ma3an.push.token';

// Registered already in this run, so a foreground sync does not call the server every time.
let registered: string | null = null;

/**
 * F20: saves this phone's Expo push token for the signed-in user (with the app language, so the
 * server writes the push in it). Needs notification permission and a real phone; does nothing
 * (and never throws) in a build without the native module, on an emulator, or offline.
 */
export async function registerPushToken(): Promise<void> {
  const N = loadNotifications();
  if (!N || !Device.isDevice) return;
  try {
    const { data } = await N.getExpoPushTokenAsync();
    const sounds = soundTags(await loadSounds());
    const key = `${data}|${getLanguage()}|${sounds.app_sound}|${sounds.room_sound}`;
    if (registered === key) return;
    const { error } = await supabase.rpc('register_push_token', {
      p_token: data,
      p_language: getLanguage(),
    });
    if (error) return;
    await AsyncStorage.setItem(TOKEN_KEY, data);
    // A new row has the default sounds already.
    if ((sounds.app_sound || sounds.room_sound) && !(await registerPushSounds(sounds))) return;
    registered = key;
  } catch {
    // Offline or Firebase not configured: the next foreground sync tries again.
  }
}

/**
 * V6-12: tells the server which sound channels this phone uses, so its pushes name them. True
 * when there is nothing to tell (no token yet: registering sends them).
 */
export async function registerPushSounds(tags: Required<SoundTags>): Promise<boolean> {
  try {
    const token = await AsyncStorage.getItem(TOKEN_KEY);
    if (!token) return true;
    return await savePushSounds(token, tags);
  } catch {
    return false;
  }
}

/** Sign-out: this phone stops receiving this account's pushes. Call BEFORE signing out (RLS). */
export async function unregisterPushToken(): Promise<void> {
  registered = null;
  try {
    const token = await AsyncStorage.getItem(TOKEN_KEY);
    if (!token) return;
    await supabase.from('push_tokens').delete().eq('token', token);
    await AsyncStorage.removeItem(TOKEN_KEY);
  } catch {
    // The server also drops tokens that Expo reports as unregistered.
  }
}
