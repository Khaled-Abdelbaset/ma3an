import { t } from '@/i18n';
import { supabase } from '@/lib/supabase';

import { dateFromRow, kindColumns, type SpecialDate } from './logic';

export type Result<T> = { data: T; error: null } | { data: null; error: string };

function fail(e: unknown): { data: null; error: string } {
  const message = (e as { message?: string }).message ?? '';
  return {
    data: null,
    error: message.includes('too_many_dates') ? t('dates.errTooMany') : t('dates.errGeneric'),
  };
}

const COLUMNS =
  'id, space_id, title, date, repeat, direction, icon, reminder_offsets, show_on_home';

/** The dates of my Room, or of every Room I am in (reminders). RLS limits it to mine. */
export async function loadSpecialDates(spaceId?: string): Promise<Result<SpecialDate[]>> {
  try {
    let query = supabase.from('special_dates').select(COLUMNS);
    if (spaceId) query = query.eq('space_id', spaceId);
    const { data, error } = await query;
    return error ? fail(error) : { data: data.map(dateFromRow), error: null };
  } catch (e) {
    return fail(e);
  }
}

export type DateDraft = Omit<SpecialDate, 'id' | 'spaceId'>;

/** A new date, or the changes to `id`. Either partner may do both. */
export async function saveSpecialDate(
  spaceId: string,
  draft: DateDraft,
  id?: string,
): Promise<Result<true>> {
  const values = {
    title: draft.title.trim(),
    date: draft.date,
    ...kindColumns(draft.kind),
    icon: draft.icon,
    reminder_offsets: draft.offsets,
    show_on_home: draft.showOnHome,
  };
  try {
    if (id) {
      // RLS hides a row I may not change, so nothing returned means nothing was saved.
      const { data, error } = await supabase
        .from('special_dates')
        .update(values)
        .eq('id', id)
        .select('id');
      if (error) return fail(error);
      return data.length > 0 ? { data: true, error: null } : fail({});
    }
    const { error } = await supabase.from('special_dates').insert({ ...values, space_id: spaceId });
    return error ? fail(error) : { data: true, error: null };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteSpecialDate(id: string): Promise<Result<true>> {
  try {
    const { error } = await supabase.from('special_dates').delete().eq('id', id);
    return error ? fail(error) : { data: true, error: null };
  } catch (e) {
    return fail(e);
  }
}
