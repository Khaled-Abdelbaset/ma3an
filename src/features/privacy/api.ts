import { supabase } from '@/lib/supabase';

import { consentsFromRow, type ConsentFlag, type Consents } from './consents';

export type Result<T> = { data: T; error: null } | { data: null; error: string };

function fail(error: unknown): { data: null; error: string } {
  return { data: null, error: (error as { message?: string } | null)?.message || 'error' };
}

/** My consent flags (RLS gives me only my own row; no row means all off). */
export async function loadConsents(): Promise<Result<Consents>> {
  try {
    const { data, error } = await supabase.from('profile_consents').select('*').maybeSingle();
    return error ? fail(error) : { data: consentsFromRow(data), error: null };
  } catch (e) {
    return fail(e);
  }
}

/**
 * The one way to change a flag: the `set_consent` function checks the name, saves the value and
 * writes the consent log, so the app can never change a flag without a log row.
 */
export async function saveConsent(flag: ConsentFlag, value: boolean): Promise<Result<Consents>> {
  try {
    const { data, error } = await supabase.rpc('set_consent', { p_flag: flag, p_value: value });
    return error ? fail(error) : { data: consentsFromRow(data), error: null };
  } catch (e) {
    return fail(e);
  }
}
