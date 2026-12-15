import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Device from 'expo-device';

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
    const key = `${data}|${getLanguage()}`;
    if (registered === key) return;
    const { error } = await supabase.rpc('register_push_token', {
      p_token: data,
      p_language: getLanguage(),
    });
    if (error) return;
    registered = key;
    await AsyncStorage.setItem(TOKEN_KEY, data);
  } catch {
    // Offline or Firebase not configured: the next foreground sync tries again.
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
