import { deviceTimeZone } from '@/features/notifications/logic';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

import type { Result } from '../api';
import { scheduleError, type Draft } from './logic';

export type Scheduled = Database['public']['Tables']['scheduled_messages']['Row'];
export type Arrival = Database['public']['Tables']['scheduled_arrivals']['Row'];

function fail(e: unknown): { data: null; error: string } {
  return { data: null, error: scheduleError((e as { message?: string }).message) };
}

/** My schedules in this Room, next one first. RLS shows nobody else's. */
export async function loadScheduled(spaceId: string): Promise<Result<Scheduled[]>> {
  try {
    const { data, error } = await supabase
      .from('scheduled_messages')
      .select('*')
      .eq('space_id', spaceId)
      .order('next_at', { ascending: true });
    return error ? fail(error) : { data, error: null };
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
    const { error } = edit
      ? await supabase.rpc('update_scheduled_message', values)
      : await supabase.rpc('create_scheduled_message', { ...values, p_space: spaceId });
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
    return error ? fail(error) : { data, error: null };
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
