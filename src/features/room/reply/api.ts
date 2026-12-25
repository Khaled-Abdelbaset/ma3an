import { t } from '@/i18n';
import { supabase } from '@/lib/supabase';

import type { Result } from '../api';
import { roomErrorMessage } from '../errors';
import { openMessages, openOne } from '../sealed/messages';
import type { Message } from '../types';
import { PIN_LIMIT } from './logic';

function fail(e: unknown): { data: null; error: string } {
  const error = e as { message?: string };
  if (/pin_limit/.test(error?.message ?? '')) {
    return { data: null, error: t('reply.pinLimit', { count: PIN_LIMIT }) };
  }
  return { data: null, error: roomErrorMessage(error, 'reply.pinFailed') };
}

/** The pinned messages of one room, newest pin first. RLS leaves out what I may not read. */
export async function loadPins(spaceId: string): Promise<Result<Message[]>> {
  try {
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .eq('space_id', spaceId)
      .not('pinned_at', 'is', null)
      .is('deleted_at', null)
      .order('pinned_at', { ascending: false })
      .limit(PIN_LIMIT);
    return error ? fail(error) : { data: await openMessages(data), error: null };
  } catch (e) {
    return fail(e);
  }
}

/** Quoted messages older than what is loaded. */
export async function loadMessagesById(spaceId: string, ids: string[]): Promise<Result<Message[]>> {
  try {
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .eq('space_id', spaceId)
      .in('id', ids);
    return error ? fail(error) : { data: await openMessages(data), error: null };
  } catch (e) {
    return fail(e);
  }
}

export async function savePin(messageId: string, pinned: boolean): Promise<Result<Message>> {
  try {
    const { data, error } = await supabase.rpc('set_message_pin', {
      p_message: messageId,
      p_pinned: pinned,
    });
    return error ? fail(error) : { data: await openOne(data), error: null };
  } catch (e) {
    return fail(e);
  }
}
