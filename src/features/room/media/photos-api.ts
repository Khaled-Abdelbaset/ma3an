import { supabase } from '@/lib/supabase';

import type { Result } from '../api';
import { roomErrorMessage } from '../errors';
import { PAGE_SIZE } from '../logic';
import { openMessages } from '../sealed/messages';
import type { Cursor, Message } from '../types';

/** One page of photo messages, newest first. RLS limits it as it does the chat. */
export async function loadPhotos(
  spaceId: string,
  before: Cursor | null,
): Promise<Result<Message[]>> {
  const failed = (e: unknown) => ({
    data: null,
    error: roomErrorMessage(e as { message?: string }, 'photos.loadFailed'),
  });
  try {
    let query = supabase
      .from('messages')
      .select('*')
      .eq('space_id', spaceId)
      .eq('kind', 'photo')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(PAGE_SIZE);
    if (before) {
      query = query.or(
        `created_at.lt.${before.createdAt},and(created_at.eq.${before.createdAt},id.lt.${before.id})`,
      );
    }
    const { data, error } = await query;
    return error ? failed(error) : { data: await openMessages(data), error: null };
  } catch (e) {
    return failed(e);
  }
}
