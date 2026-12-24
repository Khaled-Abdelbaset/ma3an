import { roomErrorMessage } from '@/features/room/errors';
import type { Message } from '@/features/room/types';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

export type EnvelopeRow = Database['public']['Tables']['message_secrets']['Row'];
export type OpenResult =
  Database['public']['Functions']['open_secret']['Returns'] extends (infer Row)[] ? Row : never;

type Result<T> = { data: T; error: null } | { data: null; error: string };

function fail(e: unknown): { data: null; error: string } {
  return { data: null, error: roomErrorMessage(e as { message?: string }) };
}

/** Seals a text for my partner. `seconds` null = view once. A repeated `clientId` sends once. */
export async function sendSecret(
  spaceId: string,
  clientId: string,
  body: string,
  seconds: number | null,
): Promise<Result<Message>> {
  try {
    const { data, error } = await supabase.rpc('send_secret', {
      p_space: spaceId,
      p_client_id: clientId,
      p_body: body,
      ...(seconds === null ? {} : { p_seconds: seconds }),
    });
    return error ? fail(error) : { data, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** The text, once. The same `openId` may ask again after a lost answer. Never cache the result. */
export async function openSecret(messageId: string, openId: string): Promise<Result<OpenResult>> {
  try {
    const { data, error } = await supabase.rpc('open_secret', {
      p_message: messageId,
      p_open_id: openId,
    });
    if (error) return fail(error);
    return data[0] ? { data: data[0], error: null } : fail(null);
  } catch (e) {
    return fail(e);
  }
}

/** Removes the text now. A failure is covered by the server's own deadline. */
export async function closeSecret(messageId: string): Promise<void> {
  try {
    await supabase.rpc('close_secret', { p_message: messageId });
  } catch {
    // The minute sweep removes it.
  }
}

export async function loadEnvelopes(spaceId: string): Promise<Result<EnvelopeRow[]>> {
  try {
    const { data, error } = await supabase
      .from('message_secrets')
      .select('*')
      .eq('space_id', spaceId)
      .order('sent_at', { ascending: false });
    return error ? fail(error) : { data, error: null };
  } catch (e) {
    return fail(e);
  }
}

let subscriptionCount = 0;

/** Live "opened" and "removed", and a reload on every (re)connection. */
export function subscribeToEnvelopes(spaceId: string, onChange: () => void): () => void {
  const channel = supabase.channel(`secrets-${spaceId}-${++subscriptionCount}`).on(
    'postgres_changes',
    {
      event: '*',
      schema: 'public',
      table: 'message_secrets',
      filter: `space_id=eq.${spaceId}`,
    },
    onChange,
  );
  channel.subscribe((status) => {
    if (status === 'SUBSCRIBED') onChange();
  });
  return () => {
    void supabase.removeChannel(channel);
  };
}
