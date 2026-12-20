import { compareSections } from '@/features/sections/logic';
import { supabase } from '@/lib/supabase';
import type { Tables } from '@/types/database';

import { t } from '@/i18n';

import { habitErrorMessage } from './errors';
import { targetFor, validateHabit, hasErrors, type HabitKind } from './validation';

export type Habit = Tables<'habits'>;
export type HabitDraft = {
  title: string;
  kind: HabitKind;
  targetText: string;
  /** Daily reminder as a `time` value ("09:00:00"), or null for none (F19). */
  remindAt?: string | null;
  /** Repeat days and the day they count from (P4); left out means "every day, as before". */
  schedule?: { days: number; days_from: string | null };
};
export type Result<T> = { data: T; error: null } | { data: null; error: string };

/** Validates again before sending, so a UI bug can never reach the database constraints. */
function toRow(draft: HabitDraft) {
  if (hasErrors(validateHabit(draft))) return null;
  const target = targetFor(draft.kind, draft.targetText);
  if (target === null) return null;
  return {
    title: draft.title.trim(),
    kind: draft.kind,
    target,
    remind_at: draft.remindAt ?? null,
    // Sent only when the form chose one, so an update from elsewhere never resets the schedule.
    ...(draft.schedule ? { days: draft.schedule.days, days_from: draft.schedule.days_from } : {}),
  };
}

/** The sections of a space in order; the one flagged `is_default` is the default. */
export async function listSections(spaceId: string): Promise<Result<Tables<'sections'>[]>> {
  const { data, error } = await supabase
    .from('sections')
    .select('*')
    .eq('space_id', spaceId)
    .order('position');
  return error
    ? { data: null, error: habitErrorMessage(error) }
    : { data: [...data].sort(compareSections), error: null };
}

export async function getHabit(habitId: string): Promise<Result<Habit>> {
  const { data, error } = await supabase.from('habits').select('*').eq('id', habitId).maybeSingle();
  if (error) return { data: null, error: habitErrorMessage(error) };
  if (!data) return { data: null, error: habitErrorMessage({ code: 'not_found' }) };
  return { data, error: null };
}

/**
 * Adds a habit at the end of its section. RLS requires a member and `created_by = auth.uid()`.
 * When no section is given, the space's first section (the default «عام») is used.
 * Mid-day rule: nothing special to do here; "done together" counts a habit from the day after
 * `created_at` (see habitCountsFrom in schedule.ts).
 */
export async function addHabit(
  spaceId: string,
  draft: HabitDraft,
  sectionId?: string,
): Promise<Result<Habit>> {
  const row = toRow(draft);
  if (!row) return { data: null, error: t('habit.err.invalid') };

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) return { data: null, error: habitErrorMessage(userError ?? {}) };

  let section = sectionId;
  if (!section) {
    const sections = await listSections(spaceId);
    if (sections.error !== null) return { data: null, error: sections.error };
    section = sections.data[0]?.id;
    if (!section) return { data: null, error: habitErrorMessage({ code: '23503' }) };
  }

  const { data: last } = await supabase
    .from('habits')
    .select('position')
    .eq('section_id', section)
    .order('position', { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data, error } = await supabase
    .from('habits')
    .insert({
      ...row,
      space_id: spaceId,
      section_id: section,
      created_by: userData.user.id,
      position: (last?.position ?? -1) + 1,
    })
    .select()
    .single();
  return error ? { data: null, error: habitErrorMessage(error) } : { data, error: null };
}

/**
 * Edits title, type and target (F10). Past check-ins stay; the database trigger
 * `on_habit_target_changed` caps today's counts when the target gets lower.
 */
export async function updateHabit(
  habitId: string,
  draft: HabitDraft,
  /** Set to move the habit to another section; it goes to the end of that section (F18). */
  moveToSectionId?: string,
): Promise<Result<Habit>> {
  const row = toRow(draft);
  if (!row) return { data: null, error: t('habit.err.invalid') };
  let move: { section_id: string; position: number } | undefined;
  if (moveToSectionId) {
    const { data: last } = await supabase
      .from('habits')
      .select('position')
      .eq('section_id', moveToSectionId)
      .order('position', { ascending: false })
      .limit(1)
      .maybeSingle();
    move = { section_id: moveToSectionId, position: (last?.position ?? -1) + 1 };
  }
  const { data, error } = await supabase
    .from('habits')
    .update({ ...row, ...move })
    .eq('id', habitId)
    .select()
    .maybeSingle();
  if (error) return { data: null, error: habitErrorMessage(error) };
  // RLS hides rows the caller can't see, so zero rows means gone (or not a member).
  if (!data) return { data: null, error: habitErrorMessage({ code: 'not_found' }) };
  return { data, error: null };
}

/**
 * Every member's count for this habit on `day` (F10 warning). RLS limits the rows to spaces I
 * belong to; only the counts are read.
 */
export async function getTodayCounts(habitId: string, day: string): Promise<Result<number[]>> {
  const { data, error } = await supabase
    .from('checkins')
    .select('count')
    .eq('habit_id', habitId)
    .eq('day', day);
  if (error) return { data: null, error: habitErrorMessage(error) };
  return { data: data.map((row) => row.count), error: null };
}

/** Deletes the habit and, through cascade, every member's check-ins for it (F11). */
export async function deleteHabit(habitId: string): Promise<{ error: string | null }> {
  const { data, error } = await supabase.from('habits').delete().eq('id', habitId).select('id');
  if (error) return { error: habitErrorMessage(error) };
  if (!data || data.length === 0) return { error: habitErrorMessage({ code: 'not_found' }) };
  return { error: null };
}
