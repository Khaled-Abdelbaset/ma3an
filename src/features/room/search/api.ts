import { supabase } from '@/lib/supabase';

import { roomErrorMessage } from '../errors';
import { openMessages } from '../sealed/messages';
import type { Cursor, Message } from '../types';
import { aroundOf, CONTEXT_NEWER, CONTEXT_OLDER } from './logic';

export type Result<T> = { data: T; error: null } | { data: null; error: string };

function fail(e: unknown): { data: null; error: string } {
  return { data: null, error: roomErrorMessage(e as { message?: string }, 'search.failed') };
}

/** One page of matching text messages, newest first. The database decides what may be found. */
export async function searchMessages(
  spaceId: string,
  term: string,
  before: Cursor | null,
): Promise<Result<Message[]>> {
  try {
    const { data, error } = await supabase.rpc('search_messages', {
      p_space: spaceId,
      p_query: term,
      ...(before ? { p_before_at: before.createdAt, p_before_id: before.id } : {}),
    });
    return error ? fail(error) : { data: await openMessages(data ?? []), error: null };
  } catch (e) {
    return fail(e);
  }
}

/** The chat around one message, newest first. RLS limits it as it does the chat. */
export async function loadAround(spaceId: string, target: Message): Promise<Result<Message[]>> {
  const at = target.created_at;
  const room = () => supabase.from('messages').select('*').eq('space_id', spaceId);
  try {
    const [older, newer] = await Promise.all([
      // The message itself and what came before it.
      room()
        .lte('created_at', at)
        .order('created_at', { ascending: false })
        .limit(CONTEXT_OLDER + 1),
      room().gt('created_at', at).order('created_at', { ascending: true }).limit(CONTEXT_NEWER),
    ]);
    if (older.error || newer.error) return fail(older.error ?? newer.error);
    const [before, after] = [await openMessages(older.data), await openMessages(newer.data)];
    return { data: aroundOf(before, after), error: null };
  } catch (e) {
    return fail(e);
  }
}
