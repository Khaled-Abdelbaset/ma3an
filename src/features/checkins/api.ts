import { resolveAvatarUrl } from '@/features/profile/avatar-api';
import { nicknameText } from '@/features/profile/open-nicknames';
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
        .select('space_id, owner_id, target_user_id, nickname, sealed, epoch')
        .eq('owner_id', myId)
        .eq('space_id', spaceId),
    ]);
    if (profiles.error) return fail(profiles.error);
    if (nicknames.error) return fail(nicknames.error);
    const names = await Promise.all(nicknames.data.map(nicknameText));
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
        nicknames: Object.fromEntries(
          nicknames.data.flatMap((n, i) => {
            const name = names[i];
            return name ? [[n.target_user_id, name]] : [];
          }),
        ),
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
