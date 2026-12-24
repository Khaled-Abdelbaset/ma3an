import { roomErrorMessage } from '@/features/room/errors';
import { t } from '@/i18n';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

import type { Secret } from './logic';

export type OpenResult =
  Database['public']['Functions']['open_secret']['Returns'] extends (infer Row)[] ? Row : never;

type Result<T> = { data: T; error: null } | { data: null; error: string };

/** The envelope only: the words are in no table the phone can read. */
const ENVELOPE = 'id, sender_id, kind, seconds, sent_at, opened_at, wiped_at, taken_back_at';
const LIST_SIZE = 100;

function fail(e: unknown): { data: null; error: string } {
  const message = (e as { message?: string } | null)?.message ?? '';
  if (/already_opened/.test(message)) return { data: null, error: t('secret.tooLate') };
  return { data: null, error: roomErrorMessage({ message }, 'secret.failed') };
}

/** Seals words for my partner. `seconds` null = view once. A repeated `id` sends once. */
export async function sendSecret(
  spaceId: string,
  id: string,
  body: string,
  seconds: number | null,
): Promise<Result<true>> {
  try {
    const { error } = await supabase.rpc('send_secret', {
      p_space: spaceId,
      p_id: id,
      p_body: body,
      ...(seconds === null ? {} : { p_seconds: seconds }),
    });
    return error ? fail(error) : { data: true, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** Seals a voice note (the m4a file in base64) for my partner. A repeated `id` sends once. */
export async function sendVoiceSecret(
  spaceId: string,
  id: string,
  audio: string,
  durationMs: number,
): Promise<Result<true>> {
  try {
    const { error } = await supabase.rpc('send_voice_secret', {
      p_space: spaceId,
      p_id: id,
      p_audio: audio,
      p_duration_ms: durationMs,
    });
    return error ? fail(error) : { data: true, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** Seals a sticker (its id only) for my partner. `seconds` null = view once. */
export async function sendStickerSecret(
  spaceId: string,
  id: string,
  stickerId: string,
  seconds: number | null,
): Promise<Result<true>> {
  try {
    const { error } = await supabase.rpc('send_sticker_secret', {
      p_space: spaceId,
      p_id: id,
      p_item: stickerId,
      ...(seconds === null ? {} : { p_seconds: seconds }),
    });
    return error ? fail(error) : { data: true, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** The words, the voice or the sticker's id, once. The same `openId` may ask again after a lost answer. Never cache the result. */
export async function openSecret(
  id: string,
  openId: string,
  sticker: boolean,
): Promise<Result<OpenResult>> {
  try {
    const { data, error } = await supabase.rpc('open_secret', {
      p_secret: id,
      p_open_id: openId,
      // Says this app can draw a sticker; without it the server keeps one sealed. Left out
      // otherwise, so words and voice still open before the migration.
      ...(sticker ? { p_stickers: true } : {}),
    });
    if (error) return fail(error);
    return data[0] ? { data: data[0], error: null } : fail(null);
  } catch (e) {
    return fail(e);
  }
}

/** Removes the words now. A failure is covered by the server's own deadline. */
export async function closeSecret(id: string): Promise<void> {
  try {
    await supabase.rpc('close_secret', { p_secret: id });
  } catch {
    // The minute sweep removes it.
  }
}

/** Mine, any time before it is opened. */
export async function takeBackSecret(id: string): Promise<Result<true>> {
  try {
    const { error } = await supabase.rpc('take_back_secret', { p_secret: id });
    return error ? fail(error) : { data: true, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** The Room's envelopes: the sealed ones first, however old, then the latest opened. */
export async function loadSecrets(spaceId: string): Promise<Result<Secret[]>> {
  try {
    const { data, error } = await supabase
      .from('room_secrets')
      .select(ENVELOPE)
      .eq('space_id', spaceId)
      .is('taken_back_at', null)
      .order('opened_at', { ascending: false, nullsFirst: true })
      .order('sent_at', { ascending: false })
      .limit(LIST_SIZE);
    return error ? fail(error) : { data, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** One envelope, or null when it is not there for me. */
export async function loadSecret(id: string): Promise<Result<Secret | null>> {
  try {
    const { data, error } = await supabase
      .from('room_secrets')
      .select(ENVELOPE)
      .eq('id', id)
      .maybeSingle();
    return error ? fail(error) : { data, error: null };
  } catch (e) {
    return fail(e);
  }
}

let subscriptionCount = 0;

/** Live "sent", "opened" and "taken back", and a reload on every (re)connection. */
export function subscribeToSecrets(spaceId: string, onChange: () => void): () => void {
  const channel = supabase
    .channel(`secrets-${spaceId}-${++subscriptionCount}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'room_secrets', filter: `space_id=eq.${spaceId}` },
      onChange,
    );
  channel.subscribe((status) => {
    if (status === 'SUBSCRIBED') onChange();
  });
  return () => {
    void supabase.removeChannel(channel);
  };
}
