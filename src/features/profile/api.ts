import { supabase } from '@/lib/supabase';

import { buildContacts, profileErrorMessage, type Contact } from './logic';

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

/** People who share a space with me, with my private nickname for each (RLS limits all reads). */
export async function loadContacts(myId: string): Promise<Result<Contact[]>> {
  try {
    const [members, nicknames] = await Promise.all([
      supabase.from('space_members').select('user_id'),
      supabase.from('nicknames').select('target_user_id, nickname').eq('owner_id', myId),
    ]);
    if (members.error) return fail(members.error);
    if (nicknames.error) return fail(nicknames.error);

    const ids = [...new Set(members.data.map((m) => m.user_id))].filter((id) => id !== myId);
    const names: Record<string, string> = {};
    if (ids.length > 0) {
      const profiles = await supabase.from('profiles').select('id, name').in('id', ids);
      if (profiles.error) return fail(profiles.error);
      for (const p of profiles.data) names[p.id] = p.name;
    }
    const nick = Object.fromEntries(nicknames.data.map((n) => [n.target_user_id, n.nickname]));
    return { data: buildContacts(myId, ids, names, nick), error: null };
  } catch (e) {
    return fail(e);
  }
}

/** Sets my private nickname for someone, or clears it when `nickname` is blank. */
export async function setNickname(
  myId: string,
  targetUserId: string,
  nickname: string,
): Promise<Result<string | null>> {
  try {
    const trimmed = nickname.trim();
    if (trimmed === '') {
      const { error } = await supabase
        .from('nicknames')
        .delete()
        .eq('owner_id', myId)
        .eq('target_user_id', targetUserId);
      return error ? fail(error) : { data: null, error: null };
    }
    const { error } = await supabase
      .from('nicknames')
      .upsert(
        { owner_id: myId, target_user_id: targetUserId, nickname: trimmed },
        { onConflict: 'owner_id,target_user_id' },
      );
    return error ? fail(error) : { data: trimmed, error: null };
  } catch (e) {
    return fail(e);
  }
}
