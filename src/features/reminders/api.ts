import { supabase } from '@/lib/supabase';

import type { ReminderHabit } from './plan';

export type ReminderSource = {
  habits: ReminderHabit[];
  spaceTitles: Record<string, string>;
  finishedToday: Set<string>;
};

/**
 * What the phone needs to plan reminders: the habits with a time in my spaces, the titles of
 * those spaces, and which of those habits I already finished today. RLS limits every query to
 * spaces I belong to, so leaving a space removes its reminders on the next sync.
 */
export async function loadReminderSource(
  userId: string,
  today: string,
): Promise<{ data: ReminderSource; error: null } | { data: null; error: string }> {
  const habits = await supabase
    .from('habits')
    .select('id, space_id, title, remind_at, days, days_from')
    .not('remind_at', 'is', null);
  if (habits.error) return { data: null, error: habits.error.message };
  if (habits.data.length === 0) {
    return { data: { habits: [], spaceTitles: {}, finishedToday: new Set() }, error: null };
  }

  const ids = habits.data.map((h) => h.id);
  const [spaces, finished] = await Promise.all([
    supabase.from('spaces').select('id, title'),
    supabase
      .from('checkins')
      .select('habit_id')
      .eq('user_id', userId)
      .eq('day', today)
      .not('completed_at', 'is', null)
      .in('habit_id', ids),
  ]);
  if (spaces.error) return { data: null, error: spaces.error.message };
  if (finished.error) return { data: null, error: finished.error.message };

  return {
    data: {
      habits: habits.data.map((h) => ({
        id: h.id,
        spaceId: h.space_id,
        title: h.title,
        remindAt: h.remind_at,
        days: h.days,
        daysFrom: h.days_from,
      })),
      spaceTitles: Object.fromEntries(spaces.data.map((s) => [s.id, s.title])),
      finishedToday: new Set(finished.data.map((c) => c.habit_id)),
    },
    error: null,
  };
}
