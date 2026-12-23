import { supabase } from '@/lib/supabase';

import { statusErrorMessage } from './errors';
import type { Status, StatusContent } from './types';

export type Result<T> = { data: T; error: null } | { data: null; error: string };

function fail(e: unknown): { data: null; error: string } {
  return { data: null, error: statusErrorMessage(e as { message?: string }) };
}

/** The newest entry of each partner (expired or not). RLS limits it to my own couple space. */
export async function loadStatuses(spaceId: string): Promise<Result<Status[]>> {
  try {
    const { data, error } = await supabase.rpc('room_statuses', { p_space: spaceId });
    return error ? fail(error) : { data: data ?? [], error: null };
  } catch (e) {
    return fail(e);
  }
}

export type NewStatus = {
  spaceId: string;
  /** The same id again returns the first entry, so a retry cannot set or send twice. */
  clientId: string;
  /** My local calendar day: this entry is that day's mood check-in. */
  day: string;
  content: StatusContent;
  minutes: number | null;
  /** Also post it in the room as a status sticker. */
  send: boolean;
};

export async function saveStatus(input: NewStatus): Promise<Result<Status>> {
  const { content } = input;
  try {
    const { data, error } = await supabase.rpc('set_status', {
      p_space: input.spaceId,
      p_client_id: input.clientId,
      p_day: input.day,
      ...('presetId' in content
        ? { p_preset: content.presetId }
        : { p_emoji: content.emoji, p_label: content.label }),
      ...(input.minutes === null ? {} : { p_minutes: input.minutes }),
      p_send: input.send,
    });
    return error ? fail(error) : { data, error: null };
  } catch (e) {
    return fail(e);
  }
}

export async function clearStatus(spaceId: string): Promise<Result<true>> {
  try {
    const { error } = await supabase.rpc('clear_status', { p_space: spaceId });
    return error ? fail(error) : { data: true, error: null };
  } catch (e) {
    return fail(e);
  }
}
