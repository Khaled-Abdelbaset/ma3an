import { t } from '@/i18n';
import { supabase } from '@/lib/supabase';

import type { Result } from '../api';
import { roomErrorMessage } from '../errors';
import { openMessages } from '../sealed/messages';
import type { Message } from '../types';

function fail(e: unknown, key: 'stars.failed' | 'stars.loadFailed'): { data: null; error: string } {
  const error = e as { message?: string };
  if (/star_limit/.test(error?.message ?? '')) return { data: null, error: t('stars.limit') };
  return { data: null, error: roomErrorMessage(error, key) };
}

/** My starred messages of one Room, latest star first. Nobody else can read them. */
export async function loadStarred(spaceId: string): Promise<Result<Message[]>> {
  try {
    const { data, error } = await supabase.rpc('starred_messages', { p_space: spaceId });
    return error
      ? fail(error, 'stars.loadFailed')
      : { data: await openMessages(data ?? []), error: null };
  } catch (e) {
    return fail(e, 'stars.loadFailed');
  }
}

export async function saveStar(messageId: string, starred: boolean): Promise<Result<true>> {
  try {
    const { error } = await supabase.rpc('set_message_star', {
      p_message: messageId,
      p_starred: starred,
    });
    return error ? fail(error, 'stars.failed') : { data: true, error: null };
  } catch (e) {
    return fail(e, 'stars.failed');
  }
}
