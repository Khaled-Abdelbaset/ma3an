import { exportKeyring } from '@/features/crypto/keys';
import { findKey } from '@/features/crypto/logic';
import { cryptoSupported } from '@/features/crypto/primitives';
import { roomErrorMessage } from '@/features/room/errors';
import { openValue } from '@/features/room/sealed/open';
import {
  currentUserId,
  loadKeys,
  partnerOf,
  retryStale,
  sealing,
  type Sealer,
} from '@/features/room/sealed/sealing';
import { t } from '@/i18n';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

import { isSealed, type Secret } from './logic';

export type OpenResult =
  Database['public']['Functions']['open_secret']['Returns'] extends (infer Row)[] ? Row : never;

type Result<T> = { data: T; error: null } | { data: null; error: string };

/** The envelope only: the words are in no table the phone can read. */
const ENVELOPE = 'id, sender_id, kind, seconds, sent_at, opened_at, wiped_at, taken_back_at';
/** The most rows one request returns; a longer history takes more requests. */
const PAGE_SIZE = 1000;
/** The key columns exist once the migration is applied, which a build with crypto needs. */
const envelope = () =>
  cryptoSupported() ? `${ENVELOPE}, space_id, sender_key, recipient_key` : ENVELOPE;
const spaceIdOf = (secret: Secret) => (secret as Secret & { space_id?: string }).space_id ?? '';

/**
 * An unopened secret cannot be encrypted again (its sender keeps no copy): once the other phone
 * changed, both see that it can no longer be opened.
 */
async function markLost(spaceId: string, list: Secret[]): Promise<Secret[]> {
  if (!list.some((secret) => secret.recipient_key && isSealed(secret))) return list;
  try {
    const userId = await currentUserId();
    const ring = await exportKeyring(userId);
    const partnerId = await partnerOf(spaceId, userId);
    const theirs = partnerId
      ? (await loadKeys(partnerId)).find((key) => !key.replaced)?.keyId
      : undefined;
    return list.map((secret) => {
      const key = secret.recipient_key;
      if (!key || !isSealed(secret)) return secret;
      const lost = secret.sender_id === userId ? key !== theirs : !findKey(ring, key);
      return lost ? { ...secret, lost } : secret;
    });
  } catch {
    return list;
  }
}

function fail(e: unknown): { data: null; error: string } {
  const message = (e as { message?: string } | null)?.message ?? '';
  if (/already_opened/.test(message)) return { data: null, error: t('secret.tooLate') };
  return { data: null, error: roomErrorMessage({ message }, 'secret.failed') };
}

type Plain = PromiseLike<{ error: { message: string } | null }>;

/**
 * Sends a secret: encrypted when this build can, else by the plain function. `payload` is what
 * only my partner may read.
 */
async function send(
  spaceId: string,
  id: string,
  kind: 'text' | 'voice' | 'sticker',
  payload: Parameters<Sealer['seal']>[2],
  seconds: number | null,
  plain: () => Plain,
): Promise<Result<true>> {
  try {
    let refused: string | null = null;
    const { error } = await retryStale(async () => {
      const how = await sealing(spaceId);
      if (how.mode === 'refused') {
        refused = how.error;
        return { error: null };
      }
      if (how.mode === 'plain') return plain();
      const { sealer } = how;
      return supabase.rpc('send_sealed_secret', {
        p_space: spaceId,
        p_id: id,
        p_kind: kind,
        p_sealed: sealer.seal({ table: 'room_secrets', spaceId, itemId: id }, 1, payload),
        p_sender_key: sealer.senderKey,
        p_recipient_key: sealer.recipientKey,
        ...(seconds === null ? {} : { p_seconds: seconds }),
      });
    });
    if (refused) return { data: null, error: refused };
    return error ? fail(error) : { data: true, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** Seals words for my partner. `seconds` null = view once. A repeated `id` sends once. */
export async function sendSecret(
  spaceId: string,
  id: string,
  body: string,
  seconds: number | null,
): Promise<Result<true>> {
  return send(spaceId, id, 'text', { text: body.trim() }, seconds, () =>
    supabase.rpc('send_secret', {
      p_space: spaceId,
      p_id: id,
      p_body: body,
      ...(seconds === null ? {} : { p_seconds: seconds }),
    }),
  );
}

/** Seals a voice note (the m4a file in base64) for my partner. A repeated `id` sends once. */
export async function sendVoiceSecret(
  spaceId: string,
  id: string,
  audio: string,
  durationMs: number,
): Promise<Result<true>> {
  return send(spaceId, id, 'voice', { audio, ms: durationMs }, null, () =>
    supabase.rpc('send_voice_secret', {
      p_space: spaceId,
      p_id: id,
      p_audio: audio,
      p_duration_ms: durationMs,
    }),
  );
}

/** Seals a sticker (its id only) for my partner. `seconds` null = view once. */
export async function sendStickerSecret(
  spaceId: string,
  id: string,
  stickerId: string,
  seconds: number | null,
): Promise<Result<true>> {
  return send(spaceId, id, 'sticker', { sticker: stickerId }, seconds, () =>
    supabase.rpc('send_sticker_secret', {
      p_space: spaceId,
      p_id: id,
      p_item: stickerId,
      ...(seconds === null ? {} : { p_seconds: seconds }),
    }),
  );
}

type Keyed = { space_id: string; sender_id: string; sender_key: string; recipient_key: string };

/** The keys of a sealed envelope, or null for a plain one. Read before it is used up. */
async function envelopeKeys(id: string): Promise<Keyed | null> {
  const { data, error } = await supabase
    .from('room_secrets')
    .select('space_id, sender_id, sender_key, recipient_key')
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data?.sender_key && data.recipient_key ? (data as Keyed) : null;
}

/** The words, the voice or the sticker's id, once. The same `openId` may ask again after a lost answer. Never cache the result. */
export async function openSecret(
  id: string,
  openId: string,
  sticker: boolean,
): Promise<Result<OpenResult>> {
  try {
    const supported = cryptoSupported();
    const keys = supported ? await envelopeKeys(id) : null;
    const userId = keys ? await currentUserId() : '';
    // Sealed for a key this phone never had: opening would only use it up.
    if (keys && !findKey(await exportKeyring(userId), keys.recipient_key)) {
      return { data: null, error: t('keys.secretLost') };
    }
    const { data, error } = await supabase.rpc('open_secret', {
      p_secret: id,
      p_open_id: openId,
      // Says this app can draw a sticker; without it the server keeps one sealed. Left out
      // otherwise, so words and voice still open before the migration.
      ...(sticker ? { p_stickers: true } : {}),
      ...(supported ? { p_sealed: true } : {}),
    });
    if (error) return fail(error);
    const row = data[0];
    if (!row) return fail(null);
    if (!row.sealed || !keys) return { data: row, error: null };
    const payload = await openValue(userId, row, {
      table: 'room_secrets',
      spaceId: keys.space_id,
      senderId: keys.sender_id,
      itemId: id,
    });
    if (!payload) return { data: null, error: t('keys.unreadable') };
    return {
      data: {
        ...row,
        body: payload.text ?? payload.sticker ?? null,
        audio: payload.audio ?? null,
        duration_ms: payload.ms ?? null,
      },
      error: null,
    };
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

/** All the Room's envelopes (never the words): the sealed ones first, then the latest opened. */
export async function loadSecrets(spaceId: string): Promise<Result<Secret[]>> {
  try {
    const all: Secret[] = [];
    for (let from = 0; ; from += PAGE_SIZE) {
      const { data, error } = await supabase
        .from('room_secrets')
        .select(envelope())
        .eq('space_id', spaceId)
        .is('taken_back_at', null)
        .order('opened_at', { ascending: false, nullsFirst: true })
        .order('sent_at', { ascending: false })
        .order('id')
        .range(from, from + PAGE_SIZE - 1);
      if (error) return fail(error);
      const page = data as unknown as Secret[];
      all.push(...page);
      if (page.length < PAGE_SIZE) break;
    }
    return { data: await markLost(spaceId, all), error: null };
  } catch (e) {
    return fail(e);
  }
}

/** One envelope, or null when it is not there for me. */
export async function loadSecret(id: string): Promise<Result<Secret | null>> {
  try {
    const { data, error } = await supabase
      .from('room_secrets')
      .select(envelope())
      .eq('id', id)
      .maybeSingle();
    if (error) return fail(error);
    const found = data as unknown as Secret | null;
    return { data: found ? (await markLost(spaceIdOf(found), [found]))[0] : null, error: null };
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
