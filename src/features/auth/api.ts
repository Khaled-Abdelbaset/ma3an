import { GoogleSignin } from '@react-native-google-signin/google-signin';
import type { Session } from '@supabase/supabase-js';

import { loadSettings } from '@/features/backup/settings';
import { resetRuns } from '@/features/backup/run';
import { unregisterPushToken } from '@/features/push/register';
import { clearReminders } from '@/features/reminders/sync';
import { clearRoomCopy } from '@/features/room/local/clear';
import { clearOfflineQueues } from '@/lib/offline-queue';
import { unlocks } from '@/features/room-lock/unlock';
import { clearQueryCache } from '@/lib/query/client';
import { supabase } from '@/lib/supabase';

import { authErrorMessage, googleErrorMessage } from './errors';
import { normalizeEmail } from './validation';

/** Every call returns a translated `error` string instead of throwing, so screens just show it. */
export type AuthResult = { error: string | null };

export async function signUpWithEmail(input: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResult> {
  try {
    // The `name` goes into user metadata; the DB trigger copies it into the profiles row.
    const { error } = await supabase.auth.signUp({
      email: normalizeEmail(input.email),
      password: input.password,
      options: { data: { name: input.name.trim() } },
    });
    return { error: error ? authErrorMessage(error) : null };
  } catch (e) {
    return { error: authErrorMessage(e as Error) };
  }
}

export async function signInWithEmail(input: {
  email: string;
  password: string;
}): Promise<AuthResult> {
  try {
    const { error } = await supabase.auth.signInWithPassword({
      email: normalizeEmail(input.email),
      password: input.password,
    });
    return { error: error ? authErrorMessage(error) : null };
  } catch (e) {
    return { error: authErrorMessage(e as Error) };
  }
}

/** Set again on every use: Drive backup configures the same library with its own scope. */
function configureGoogle() {
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  if (!webClientId) {
    throw Object.assign(new Error('Missing EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID'), {
      code: 'MISSING_CLIENT_ID',
    });
  }
  // The *web* client ID makes Google put the audience Supabase expects into the ID token.
  GoogleSignin.configure({ webClientId });
}

/**
 * One button for both sign-up and sign-in (F2): the native Google picker gives an ID token and
 * Supabase exchanges it for a session. A new email creates the user (the DB trigger fills the
 * profile from Google's name and photo); an existing email opens the same account as F1.
 */
export async function signInWithGoogle(): Promise<AuthResult> {
  try {
    configureGoogle();
    await GoogleSignin.hasPlayServices();
    // Forget any remembered account first, otherwise Google may skip the picker and reuse it.
    // Sign-out alone is not enough: the app can be killed or the session expire without it.
    await GoogleSignin.signOut().catch(() => null);
    const response = await GoogleSignin.signIn();
    if (response.type !== 'success') {
      return { error: googleErrorMessage({ code: 'SIGN_IN_CANCELLED' }) };
    }
    const token = response.data.idToken;
    if (!token) return { error: googleErrorMessage({ code: 'NO_ID_TOKEN' }) };
    const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token });
    return { error: error ? googleErrorMessage(error) : null };
  } catch (e) {
    return { error: googleErrorMessage(e as { code?: string; message?: string }) };
  }
}

/** Google remembers one account: forgetting it would also cut the backup's access to Drive. */
async function keepsDriveAccount(): Promise<boolean> {
  const userId = (await supabase.auth.getSession()).data.session?.user.id;
  return !!userId && !!(await loadSettings(userId)).email;
}

export async function signOut(): Promise<AuthResult> {
  try {
    // First, before any network call that can fail: this person's cached data (memory and disk)
    // must not stay on the phone for the next account.
    await clearQueryCache();
    // Messages still waiting to be sent are this person's too.
    await clearOfflineQueues();
    // PB2: the Room's messages, photos and voice notes kept on this phone.
    await clearRoomCopy();
    // Reminders of this account must not keep firing on a phone nobody is signed in on.
    await clearReminders().catch(() => null);
    await unregisterPushToken();
    // A backup account stays for the next sign-in (PRIVACY_DESIGN.md §9), so read it now.
    const backupConnected = await keepsDriveAccount().catch(() => false);
    resetRuns();
    await unlocks.clear(); // MA3-322: the next sign-in answers the Room lock again
    const { error } = await supabase.auth.signOut();
    // Also forget the Google account so the next sign-in shows the picker again. Harmless for
    // email users, and a failure here must not block sign-out.
    if (!backupConnected) await GoogleSignin.signOut().catch(() => null);
    return { error: error ? authErrorMessage(error) : null };
  } catch (e) {
    return { error: authErrorMessage(e as Error) };
  }
}

export async function getSession(): Promise<Session | null> {
  const { data } = await supabase.auth.getSession();
  return data.session;
}

/** Calls `onSignedOut` when the session is removed, also when the server ends it. */
export function onSignedOut(onSignedOut: () => void): () => void {
  const { data } = supabase.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') onSignedOut();
  });
  return () => data.subscription.unsubscribe();
}

/** Calls `onChange` on sign-in, sign-out and token refresh. Returns an unsubscribe function. */
export function onAuthChange(onChange: (session: Session | null) => void): () => void {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => onChange(session));
  return () => data.subscription.unsubscribe();
}
