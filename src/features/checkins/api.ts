import type { RealtimeChannel } from '@supabase/supabase-js';

import { resolveAvatarUrl } from '@/features/profile/avatar-api';
import { supabase } from '@/lib/supabase';

import { checkinErrorMessage } from './logic';
import type { PersonNames } from './people';
import type { FinishRow } from './together';
import type { CheckinRow, Result, TodayData } from './types';

function fail(e: unknown): { data: null; error: string } {
  return { data: null, error: checkinErrorMessage(e as { message?: string }) };
}

/**
 * The only write path for check-ins (F12, F13). The function checks that I am a member, adds
 * `delta` to my count and clamps it to 0..target. Never insert or update `checkins` directly:
 * the table has no write privilege for clients.
 */
export async function bumpCheckin(
  habitId: string,
  day: string,
  delta: number,
): Promise<Result<CheckinRow>> {
  try {
    const { data, error } = await supabase.rpc('bump_checkin', {
      p_habit: habitId,
      p_day: day,
      p_delta: delta,
    });
    return error ? fail(error) : { data, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** Loads a space's sections, habits, members and today's check-ins in one go. */
export async function loadToday(spaceId: string, day: string): Promise<Result<TodayData>> {
  try {
    const [sections, habits, members] = await Promise.all([
      supabase.from('sections').select('*').eq('space_id', spaceId).order('position'),
      supabase.from('habits').select('*').eq('space_id', spaceId).order('position'),
      supabase.from('space_members').select('user_id, joined_at, role').eq('space_id', spaceId),
    ]);
    if (sections.error) return fail(sections.error);
    if (habits.error) return fail(habits.error);
    if (members.error) return fail(members.error);

    const habitIds = habits.data.map((h) => h.id);
    let checkins: CheckinRow[] = [];
    if (habitIds.length > 0) {
      const result = await supabase
        .from('checkins')
        .select('*')
        .eq('day', day)
        .in('habit_id', habitIds);
      if (result.error) return fail(result.error);
      checkins = result.data;
    }
    return {
      data: {
        sections: sections.data,
        habits: habits.data,
        members: members.data,
        checkins,
      },
      error: null,
    };
  } catch (e) {
    return fail(e);
  }
}

type CheckinEvent = { eventType: 'INSERT' | 'UPDATE' | 'DELETE'; row: CheckinRow };

// One topic per subscription: supabase-js reuses an open channel of the same name, and adding
// callbacks to a subscribed channel throws.
let subscriptionCount = 0;

/**
 * Live updates for one space. `checkins` has no `space_id`, so its events are unfiltered here
 * (RLS limits them to my spaces) and the caller keeps only rows of this space's habits.
 * Habit and member changes are filtered by `space_id` and just ask for a reload.
 */
export function subscribeToToday(
  spaceId: string,
  handlers: { onCheckin: (event: CheckinEvent) => void; onStructureChange: () => void },
): () => void {
  const channel: RealtimeChannel = supabase
    .channel(`today-${spaceId}-${++subscriptionCount}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'checkins' }, (payload) => {
      const row = (payload.eventType === 'DELETE' ? payload.old : payload.new) as CheckinRow;
      if (row?.habit_id) handlers.onCheckin({ eventType: payload.eventType, row });
    })
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'habits', filter: `space_id=eq.${spaceId}` },
      handlers.onStructureChange,
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'space_members', filter: `space_id=eq.${spaceId}` },
      handlers.onStructureChange,
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Member names (visible to people who share a space) and MY private nicknames for them in THIS
 * space. A nickname belongs to one space, so the same person can have another one elsewhere.
 */
export async function loadPeople(
  userIds: string[],
  myId: string,
  spaceId: string,
): Promise<Result<PersonNames>> {
  try {
    const [profiles, nicknames] = await Promise.all([
      supabase.from('profiles').select('id, name, avatar_url').in('id', userIds),
      // RLS already returns only my rows; the filter makes the intent explicit.
      supabase
        .from('nicknames')
        .select('target_user_id, nickname')
        .eq('owner_id', myId)
        .eq('space_id', spaceId),
    ]);
    if (profiles.error) return fail(profiles.error);
    if (nicknames.error) return fail(nicknames.error);
    const links = await Promise.all(profiles.data.map((p) => resolveAvatarUrl(p.avatar_url)));
    const avatars: Record<string, string> = {};
    profiles.data.forEach((p, i) => {
      const link = links[i];
      if (link) avatars[p.id] = link;
    });
    return {
      data: {
        avatars,
        profiles: Object.fromEntries(profiles.data.map((p) => [p.id, p.name])),
        nicknames: Object.fromEntries(nicknames.data.map((n) => [n.target_user_id, n.nickname])),
      },
      error: null,
    };
  } catch (e) {
    return fail(e);
  }
}

const PAGE = 1000;
const MAX_PAGES = 20;

/**
 * Finished check-ins of the given habits from `fromDay` up to (not including) `beforeDay`, for
 * the streak. RLS limits it to my spaces; pages of 1000 keep it under the server's row cap.
 */
export async function loadFinishHistory(
  habitIds: string[],
  fromDay: string,
  beforeDay: string,
): Promise<Result<FinishRow[]>> {
  if (habitIds.length === 0) return { data: [], error: null };
  try {
    const rows: FinishRow[] = [];
    for (let page = 0; page < MAX_PAGES; page++) {
      const { data, error } = await supabase
        .from('checkins')
        .select('habit_id, user_id, day, completed_at')
        .in('habit_id', habitIds)
        .gte('day', fromDay)
        .lt('day', beforeDay)
        .not('completed_at', 'is', null)
        .order('day')
        .order('habit_id')
        .order('user_id')
        .range(page * PAGE, page * PAGE + PAGE - 1);
      if (error) return fail(error);
      rows.push(...data);
      if (data.length < PAGE) break;
    }
    return { data: rows, error: null };
  } catch (e) {
    return fail(e);
  }
}
