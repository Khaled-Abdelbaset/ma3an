import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import type { Database } from '@/types/database';

import { trackedFetch } from './query/connectivity';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error('Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY in .env');
}

/**
 * The one Supabase client. The session is stored in AsyncStorage, so the user stays signed in
 * after the app is closed (F3). Only the anon key is used here; access is enforced by RLS.
 */
export const supabase = createClient<Database>(url, anonKey, {
  // Reports whether requests reach the server, which is how the app knows it is offline.
  global: { fetch: trackedFetch() },
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Tokens refresh only while the app is in the foreground (no timers run in the background).
AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});
