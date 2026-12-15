import type { RealtimeChannel } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';

import { checkinErrorMessage } from './logic';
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
    .channel(`today-${spaceId}`)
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
