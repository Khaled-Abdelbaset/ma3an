import type { RealtimeChannel } from '@supabase/supabase-js';

import { toLocalDateString } from '@/lib/date';
import { supabase } from '@/lib/supabase';

import { computeProgress, isSpaceType, spaceErrorMessage } from './logic';
import type { SpaceRow, SpaceSummary, SpaceType } from './types';

/** Every call returns an Arabic `error` instead of throwing, so screens just show it. */
export type Result<T> = { data: T; error: null } | { data: null; error: string };

function fail(e: unknown): { data: null; error: string } {
  return { data: null, error: spaceErrorMessage(e as { message?: string }) };
}

/** F5: all writes go through the `create_space` function, never an insert from the client. */
export async function createSpace(name: string, type: SpaceType): Promise<Result<SpaceRow>> {
  try {
    const { data, error } = await supabase.rpc('create_space', {
      p_name: name.trim(),
      p_type: type,
    });
    return error ? fail(error) : { data, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** F7: the server checks the code, the member limit and duplicate membership. */
export async function joinSpace(code: string): Promise<Result<SpaceRow>> {
  try {
    const { data, error } = await supabase.rpc('join_space', { p_code: code });
    return error ? fail(error) : { data, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** F6: owner only. The old code stops working at once. */
export async function renewInviteCode(spaceId: string): Promise<Result<string>> {
  try {
    const { data, error } = await supabase.rpc('renew_invite_code', { p_space: spaceId });
    return error ? fail(error) : { data, error: null };
  } catch (e) {
    return fail(e);
  }
}

/**
 * F8: the spaces I belong to, with member counts and today's progress.
 * RLS already limits every table to my own spaces, so no filter by user is needed.
 */
export async function listSpaces(userId: string): Promise<Result<SpaceSummary[]>> {
  try {
    const { data: rows, error } = await supabase
      .from('spaces')
      .select('id, title, type, max_members, invite_code, owner_id, created_at')
      .order('created_at', { ascending: true });
    if (error) return fail(error);

    const today = toLocalDateString();
    const [members, habits, checkins] = await Promise.all([
      supabase.from('space_members').select('space_id, user_id, joined_at'),
      supabase.from('habits').select('id, space_id, created_at'),
      supabase.from('checkins').select('habit_id, user_id, completed_at').eq('day', today),
    ]);
    if (members.error) return fail(members.error);
    if (habits.error) return fail(habits.error);
    if (checkins.error) return fail(checkins.error);

    const summaries: SpaceSummary[] = (rows ?? [])
      .filter((row) => isSpaceType(row.type))
      .map((row) => {
        const spaceMembers = members.data.filter((m) => m.space_id === row.id);
        const spaceHabits = habits.data.filter((h) => h.space_id === row.id);
        return {
          id: row.id,
          title: row.title,
          type: row.type as SpaceType,
          maxMembers: row.max_members,
          memberCount: spaceMembers.length,
          inviteCode: row.invite_code,
          isOwner: row.owner_id === userId,
          progress: computeProgress(spaceHabits, spaceMembers, checkins.data, today),
        };
      });
    return { data: summaries, error: null };
  } catch (e) {
    return fail(e);
  }
}

// supabase-js hands back the existing channel for a topic that is still open, and adding
// callbacks to a subscribed channel throws. So every subscription gets its own topic.
let subscriptionCount = 0;

/**
 * Calls `onChange` when anything that changes the list happens: someone joins, leaves or
 * removes me, or a habit or check-in changes. Returns an unsubscribe function.
 * Realtime events are already limited to my spaces by RLS.
 */
export function subscribeToSpaceChanges(onChange: () => void): () => void {
  const channel: RealtimeChannel = supabase
    .channel(`spaces-list-${++subscriptionCount}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'space_members' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'habits' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'checkins' }, onChange)
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}
