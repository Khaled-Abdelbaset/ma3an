/** PB2: what the sync asks the server beyond what the chat already did. Reads only. */
import { supabase } from '@/lib/supabase';

import type { Result } from '../api';
import { roomErrorMessage } from '../errors';
import { openMessages } from '../sealed/messages';
import type { Message } from '../types';

export const SYNC_PAGE = 100;

function fail(e: unknown): { data: null; error: string } {
  return { data: null, error: roomErrorMessage(e as { message?: string }) };
}

/** Messages from `since` on, oldest first: what arrived while the phone was not looking. */
export async function loadMessagesSince(
  spaceId: string,
  since: string,
  from: number,
): Promise<Result<Message[]>> {
  try {
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .eq('space_id', spaceId)
      .not('kind', 'in', '(ping,status)')
      .gte('created_at', since)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + SYNC_PAGE - 1);
    return error ? fail(error) : { data: await openMessages(data), error: null };
  } catch (e) {
    return fail(e);
  }
}

/** Messages edited, unsent, sealed again or given a link preview from `since` on. */
export async function loadChanges(
  spaceId: string,
  since: string,
  from: number,
): Promise<Result<Message[]>> {
  try {
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .eq('space_id', spaceId)
      .or(
        `edited_at.gte."${since}",deleted_at.gte."${since}",link_preview_at.gte."${since}",resealed_at.gte."${since}"`,
      )
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + SYNC_PAGE - 1);
    return error ? fail(error) : { data: await openMessages(data), error: null };
  } catch (e) {
    return fail(e);
  }
}

/** Ids I deleted for myself from `since` on, also on another phone. RLS shows only mine. */
export async function loadHides(since: string, from: number): Promise<Result<string[]>> {
  try {
    const { data, error } = await supabase
      .from('message_hides')
      .select('message_id')
      .gte('hidden_at', since)
      .order('hidden_at', { ascending: true })
      .order('message_id', { ascending: true })
      .range(from, from + SYNC_PAGE - 1);
    return error ? fail(error) : { data: data.map((r) => r.message_id), error: null };
  } catch (e) {
    return fail(e);
  }
}

/** Which of these files' records the server still has. */
export async function loadKept(
  table: 'room_media' | 'room_sounds',
  ids: string[],
): Promise<Result<string[]>> {
  try {
    const { data, error } = await supabase.from(table).select('id').in('id', ids);
    return error ? fail(error) : { data: data.map((r) => r.id), error: null };
  } catch (e) {
    return fail(e);
  }
}
