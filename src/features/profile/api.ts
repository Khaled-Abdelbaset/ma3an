import { supabase } from '@/lib/supabase';

import { profileErrorMessage } from './logic';

/** Every call returns an Arabic `error` instead of throwing, so screens just show it. */
export type Result<T> = { data: T; error: null } | { data: null; error: string };

function fail(e: unknown): { data: null; error: string } {
  return { data: null, error: profileErrorMessage(e as { message?: string }) };
}

/** My own profile row (name and avatar). RLS lets me read it. */
export async function loadMyProfile(
  myId: string,
): Promise<Result<{ name: string; avatarUrl: string | null }>> {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('name, avatar_url')
      .eq('id', myId)
      .single();
    if (error) return fail(error);
    return { data: { name: data.name, avatarUrl: data.avatar_url }, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** Only `name` and `avatar_url` are updatable, and only on my own row (column grant + RLS). */
export async function updateMyName(myId: string, name: string): Promise<Result<string>> {
  try {
    const trimmed = name.trim();
    const { error } = await supabase.from('profiles').update({ name: trimmed }).eq('id', myId);
    return error ? fail(error) : { data: trimmed, error: null };
  } catch (e) {
    return fail(e);
  }
}

/**
 * Sets my private nickname for someone IN ONE SPACE, or clears it when `nickname` is blank.
 * Goes through `set_space_nickname()`: the old client-side upsert always failed with "permission
 * denied" because PostgREST updates every column and clients may only update `nickname` (QA #29).
 * RLS still decides: only my own rows, and both of us must be members of that space.
 */
export async function setNickname(
  spaceId: string,
  targetUserId: string,
  nickname: string,
): Promise<Result<string | null>> {
  try {
    const { data, error } = await supabase.rpc('set_space_nickname', {
      p_space: spaceId,
      p_target: targetUserId,
      p_nickname: nickname.trim(),
    });
    return error ? fail(error) : { data: data ?? null, error: null };
  } catch (e) {
    return fail(e);
  }
}
