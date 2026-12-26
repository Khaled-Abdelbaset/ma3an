import { supabase } from '@/lib/supabase';

import type { CategoryId, PrefRow, QuietHours, SoundTags } from './channels';

/** Calls return an `error` text key's message instead of throwing; screens show it in a banner. */
export type Result<T> = { data: T; error: null } | { data: null; error: string };

function fail(error: { message?: string } | null | unknown): { data: null; error: string } {
  const message = (error as { message?: string } | null)?.message;
  return { data: null, error: message || 'error' };
}

/** All my switches (RLS returns only my own rows). */
export async function loadPreferences(): Promise<Result<PrefRow[]>> {
  try {
    const { data, error } = await supabase
      .from('notification_preferences')
      .select('category, space_id, enabled');
    return error ? fail(error) : { data: data ?? [], error: null };
  } catch (e) {
    return fail(e);
  }
}

/**
 * Sets one switch, or removes it with `enabled` null so the scope follows the broader setting.
 * `spaceId` null is "all my spaces". Written as delete-then-insert because the unique key treats
 * a null space as one scope and an upsert on a nullable column is not portable.
 */
export async function savePreference(
  myId: string,
  category: CategoryId,
  spaceId: string | null,
  enabled: boolean | null,
): Promise<Result<null>> {
  try {
    const scope = supabase
      .from('notification_preferences')
      .delete()
      .eq('user_id', myId)
      .eq('category', category);
    const removed = await (spaceId ? scope.eq('space_id', spaceId) : scope.is('space_id', null));
    if (removed.error) return fail(removed.error);
    if (enabled === null) return { data: null, error: null };
    const { error } = await supabase
      .from('notification_preferences')
      .insert({ user_id: myId, category, space_id: spaceId, enabled });
    return error ? fail(error) : { data: null, error: null };
  } catch (e) {
    return fail(e);
  }
}

export async function loadQuietHours(): Promise<Result<QuietHours | null>> {
  try {
    const { data, error } = await supabase
      .from('notification_quiet_hours')
      .select('enabled, start_minute, end_minute, timezone')
      .maybeSingle();
    return error ? fail(error) : { data, error: null };
  } catch (e) {
    return fail(e);
  }
}

export async function saveQuietHours(myId: string, quiet: QuietHours): Promise<Result<QuietHours>> {
  try {
    const { error } = await supabase
      .from('notification_quiet_hours')
      .upsert(
        { user_id: myId, ...quiet, updated_at: new Date().toISOString() },
        { onConflict: 'user_id' },
      );
    return error ? fail(error) : { data: quiet, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** V6-12: the sound tags of this phone's push token (RLS: only my own rows). */
export async function savePushSounds(token: string, tags: SoundTags): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('push_tokens')
      .update(tags as { app_sound: string; room_sound: string })
      .eq('token', token);
    return !error;
  } catch {
    return false;
  }
}
