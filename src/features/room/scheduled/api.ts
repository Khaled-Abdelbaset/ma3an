import { cryptoSupported } from '@/features/crypto/primitives';
import { deviceTimeZone } from '@/features/notifications/logic';
import { t } from '@/i18n';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

import type { Result } from '../api';
import { openValue } from '../sealed/open';
import { currentUserId, retryStale, sealing } from '../sealed/sealing';
import { scheduleError, type Draft } from './logic';

export type Scheduled = Database['public']['Tables']['scheduled_messages']['Row'];
export type Arrival = Omit<Database['public']['Tables']['scheduled_arrivals']['Row'], 'body'> & {
  /** Null once the server has removed it and this phone has no copy. */
  body: string | null;
  unreadable?: boolean;
};

function fail(e: unknown): { data: null; error: string } {
  return { data: null, error: scheduleError((e as { message?: string }).message) };
}

/** Sealed words are opened here; a repeat was sealed once, for its schedule's id. */
export async function openRows<
  T extends Scheduled | Database['public']['Tables']['scheduled_arrivals']['Row'],
>(rows: T[]): Promise<(T & { unreadable?: boolean })[]> {
  if (!rows.some((row) => row.sealed)) return rows;
  const userId = await currentUserId();
  return Promise.all(
    rows.map(async (row) => {
      if (!row.sealed) return row;
      const payload = await openValue(userId, row, {
        table: 'scheduled_messages',
        spaceId: row.space_id,
        senderId: row.sender_id,
        itemId: ('schedule_id' in row ? row.schedule_id : row.id) ?? row.id,
      });
      if (!payload) return { ...row, sealed: null, body: t('keys.unreadable'), unreadable: true };
      return { ...row, sealed: null, body: (payload.text ?? null) as string };
    }),
  );
}

/** My schedules in this Room, next one first. RLS shows nobody else's. */
export async function loadScheduled(spaceId: string): Promise<Result<Scheduled[]>> {
  try {
    const { data, error } = await supabase
      .from('scheduled_messages')
      .select('*')
      .eq('space_id', spaceId)
      .order('next_at', { ascending: true });
    return error ? fail(error) : { data: await openRows(data), error: null };
  } catch (e) {
    return fail(e);
  }
}

/**
 * Creates, or edits when `edit` is true. The id is chosen by the screen, so saving again after a
 * lost answer does not schedule twice.
 */
export async function saveScheduled(
  spaceId: string,
  id: string,
  draft: Draft,
  edit: boolean,
): Promise<Result<true>> {
  const values = {
    p_id: id,
    p_body: draft.body.trim(),
    p_date: draft.date ?? '',
    p_time: draft.time ?? '',
    p_timezone: deviceTimeZone(),
    p_repeat: draft.repeat,
    p_weekdays: draft.repeat === 'weekly' ? draft.weekdays : [],
    ...(draft.repeat !== 'none' && draft.until ? { p_until: draft.until } : {}),
  };
  try {
    let refused: string | null = null;
    const { error } = await retryStale(async () => {
      const how = await sealing(spaceId);
      if (how.mode === 'refused') {
        refused = how.error;
        return { error: null };
      }
      if (how.mode === 'plain') {
        return edit
          ? supabase.rpc('update_scheduled_message', values)
          : supabase.rpc('create_scheduled_message', { ...values, p_space: spaceId });
      }
      const { sealer } = how;
      let rev = 1;
      if (edit && cryptoSupported()) {
        const current = await supabase
          .from('scheduled_messages')
          .select('rev')
          .eq('id', id)
          .single();
        if (current.error) return current;
        rev = current.data.rev + 1;
      }
      const { p_body, ...rules } = values;
      return supabase.rpc('save_sealed_scheduled', {
        ...rules,
        p_until: values.p_until ?? null,
        p_space: spaceId,
        p_sealed: sealer.seal({ table: 'scheduled_messages', spaceId, itemId: id }, rev, {
          text: p_body,
        }),
        p_sender_key: sealer.senderKey,
        p_recipient_key: sealer.recipientKey,
        p_edit: edit,
        p_rev: rev,
      });
    });
    if (refused) return { data: null, error: refused };
    return error ? fail(error) : { data: true, error: null };
  } catch (e) {
    return fail(e);
  }
}

export async function setScheduledPaused(id: string, paused: boolean): Promise<Result<true>> {
  try {
    const { error } = await supabase.rpc('set_scheduled_message_paused', {
      p_id: id,
      p_paused: paused,
    });
    return error ? fail(error) : { data: true, error: null };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteScheduled(id: string): Promise<Result<true>> {
  try {
    const { error } = await supabase.rpc('delete_scheduled_message', { p_id: id });
    return error ? fail(error) : { data: true, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** The scheduled messages that have arrived, newest first. RLS hides what I may not read. */
export async function loadDelivered(spaceId: string): Promise<Result<Arrival[]>> {
  try {
    const { data, error } = await supabase
      .from('scheduled_arrivals')
      .select('*')
      .eq('space_id', spaceId)
      .order('delivered_at', { ascending: false })
      .limit(50);
    return error ? fail(error) : { data: await openRows(data), error: null };
  } catch (e) {
    return fail(e);
  }
}

/**
 * "I saw the Received tab up to this arrival." The server tells the sender only with my consent
 * for read receipts. A failure is retried on the next visit.
 */
export async function markScheduledSeen(spaceId: string, upTo: string): Promise<boolean> {
  try {
    const { error } = await supabase.rpc('mark_scheduled_seen', { p_space: spaceId, p_upto: upTo });
    return !error;
  } catch {
    return false;
  }
}
