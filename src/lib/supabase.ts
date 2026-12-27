import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import type { Database } from '@/types/database';

import { trackedFetch } from './query/connectivity';
import { wakeRealtime } from './realtime-wake';
import { droppableFetch } from './stale-requests';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error('Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY in .env');
}

const REQUEST_TIMEOUT_MS = 20_000;
const requests = droppableFetch();

/**
 * The one Supabase client. The session is stored in AsyncStorage, so the user stays signed in
 * after the app is closed (F3). Only the anon key is used here; access is enforced by RLS.
 */
export const supabase = createClient<Database>(url, anonKey, {
  // Android's requests in React Native have no time limit, so one that died while the phone slept
  // never ends, and the chat's sync waits behind it (V6-5). An aborted write may still have
  // reached the server: sends repeat safely by their id, and a failed tap reloads.
  db: { timeout: REQUEST_TIMEOUT_MS },
  // Reports whether requests reach the server, which is how the app knows it is offline.
  global: { fetch: trackedFetch(requests.fetch) },
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Tokens refresh only while the app is in the foreground (no timers run in the background).
// Coming back, the Realtime connection is checked at once.
let cancelWake: (() => void) | undefined;
AppState.addEventListener('change', (state) => {
  cancelWake?.();
  if (state === 'background') requests.sleep();
  if (state === 'active') {
    requests.wake();
    supabase.auth.startAutoRefresh();
    cancelWake = wakeRealtime(supabase.realtime);
  } else {
    supabase.auth.stopAutoRefresh();
  }
});
