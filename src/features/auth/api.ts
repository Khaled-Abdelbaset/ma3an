import type { Session } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';

import { authErrorMessage } from './errors';
import { normalizeEmail } from './validation';

/** Every call returns an Arabic `error` string instead of throwing, so screens just show it. */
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

export async function signOut(): Promise<AuthResult> {
  try {
    const { error } = await supabase.auth.signOut();
    return { error: error ? authErrorMessage(error) : null };
  } catch (e) {
    return { error: authErrorMessage(e as Error) };
  }
}

export async function getSession(): Promise<Session | null> {
  const { data } = await supabase.auth.getSession();
  return data.session;
}

/** Calls `onChange` on sign-in, sign-out and token refresh. Returns an unsubscribe function. */
export function onAuthChange(onChange: (session: Session | null) => void): () => void {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => onChange(session));
  return () => data.subscription.unsubscribe();
}
