import { openRoomRow, roomWriter } from '@/features/room/sealed/room-seal';
import { newClientId } from '@/features/room/logic';
import { t } from '@/i18n';
import { supabase } from '@/lib/supabase';

import { dateFromRow, kindColumns, type SpecialDate, type SpecialDateRow } from './logic';

export type Result<T> = { data: T; error: null } | { data: null; error: string };

function fail(e: unknown): { data: null; error: string } {
  const message = (e as { message?: string }).message ?? '';
  return {
    data: null,
    error: message.includes('too_many_dates') ? t('dates.errTooMany') : t('dates.errGeneric'),
  };
}

const COLUMNS =
  'id, space_id, title, date, at_time, repeat, direction, icon, reminder_offsets, show_on_home, sealed, epoch';

type StoredDate = Omit<SpecialDateRow, 'title' | 'date'> & {
  title: string | null;
  date: string | null;
  sealed: string | null;
  epoch: number | null;
};

/** What a sealed row holds: the columns it leaves empty. */
type DateValue = Omit<SpecialDateRow, 'id' | 'space_id'>;

/** A date this phone cannot open yet is left out rather than shown blank. */
async function opened(row: StoredDate): Promise<SpecialDate | null> {
  const { sealed, epoch, title, date, ...rest } = row;
  if (!sealed) return title && date ? dateFromRow({ ...rest, title, date }) : null;
  const value = await openRoomRow<DateValue>(row.space_id, 'special_dates', row.id, {
    sealed,
    epoch,
  });
  return value ? dateFromRow({ ...value, id: row.id, space_id: row.space_id }) : null;
}

/** The dates of my Room, or of every Room I am in (reminders). RLS limits it to mine. */
export async function loadSpecialDates(spaceId?: string): Promise<Result<SpecialDate[]>> {
  try {
    let query = supabase.from('special_dates').select(COLUMNS);
    if (spaceId) query = query.eq('space_id', spaceId);
    const { data, error } = await query;
    if (error) return fail(error);
    const dates = await Promise.all(data.map(opened));
    return { data: dates.filter((date) => date !== null), error: null };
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
    at_time: draft.time,
    ...kindColumns(draft.kind),
    icon: draft.icon,
    reminder_offsets: draft.offsets,
    show_on_home: draft.showOnHome,
  };
  try {
    const writer = await roomWriter(spaceId, 'special_dates');
    if (writer.mode === 'locked') return { data: null, error: t('keys.roomLocked') };
    const rowId = id ?? newClientId();
    const stored =
      writer.mode === 'sealed'
        ? {
            title: null,
            date: null,
            at_time: null,
            sealed: writer.seal(rowId, values),
            epoch: writer.epoch,
          }
        : values;
    if (id) {
      // RLS hides a row I may not change, so nothing returned means nothing was saved.
      const { data, error } = await supabase
        .from('special_dates')
        .update(stored)
        .eq('id', id)
        .select('id');
      if (error) return fail(error);
      return data.length > 0 ? { data: true, error: null } : fail({});
    }
    const { error } = await supabase
      .from('special_dates')
      .insert({ ...stored, space_id: spaceId, ...(writer.mode === 'sealed' ? { id: rowId } : {}) });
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
