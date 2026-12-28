import type { RealtimeChannel } from '@supabase/supabase-js';

import { checkDeviceKey } from '@/features/crypto/keys';
import { cryptoSupported } from '@/features/crypto/primitives';
import { isOnline } from '@/lib/query/connectivity';
import { supabase } from '@/lib/supabase';

import { editErrorMessage, roomErrorMessage } from './errors';
import { PAGE_SIZE } from './logic';
import { openMessages, openOne } from './sealed/messages';
import { currentUserId, retryStale, sealing } from './sealed/sealing';
import type { Cursor, Message, Receipt } from './types';

export type Result<T> = { data: T; error: null } | { data: null; error: string };

/** A send that may work later: no network, a sign-in still refreshing, or too many at once. */
export function isTransient(e: unknown, online: boolean): boolean {
  const message = (e as { message?: string } | null)?.message ?? '';
  return !online || /network|fetch|timeout|abort|rate_limited|jwt|not_authenticated/i.test(message);
}

export type SendResult =
  | { data: Message; error: null }
  | {
      data: null;
      error: string;
      transient?: boolean;
      /** Waiting for something other than the network: what, for under the message. */
      waiting?: string;
    };

function fail(e: unknown): { data: null; error: string } {
  return { data: null, error: roomErrorMessage(e as { message?: string }) };
}

/** One page of history, newest first, older than `before`. RLS limits it to my own couple room. */
export async function loadMessages(
  spaceId: string,
  before: Cursor | null,
  limit: number = PAGE_SIZE,
): Promise<Result<Message[]>> {
  try {
    let query = supabase
      .from('messages')
      .select('*')
      .eq('space_id', spaceId)
      // Old ping and status rows are not chat (MA3-183, MA3-322). Left out here too, so a page is
      // never made of them.
      .not('kind', 'in', '(ping,status)')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(limit);
    if (before) {
      query = query.or(
        `created_at.lt.${before.createdAt},and(created_at.eq.${before.createdAt},id.lt.${before.id})`,
      );
    }
    const { data, error } = await query;
    return error ? fail(error) : { data: await openMessages(data), error: null };
  } catch (e) {
    return fail(e);
  }
}

/**
 * Sends a text, or a sticker when `itemId` is given, through `send_message()`, or through
 * `send_reply()` when it answers `replyTo`. The same `clientId` again returns the first message.
 */
export async function sendMessage(
  spaceId: string,
  clientId: string,
  body: string,
  itemId?: string,
  replyTo?: string,
): Promise<SendResult> {
  const failSend = (e: unknown) => ({ ...fail(e), transient: isTransient(e, isOnline()) });
  try {
    const args = {
      p_space: spaceId,
      p_client_id: clientId,
      ...(itemId ? { p_kind: 'sticker', p_item: itemId } : { p_body: body }),
    };
    let refused: SendResult | null = null;
    const { data, error } = await retryStale(async () => {
      // Sealed at the moment of sending, so it is always for the current keys.
      const how = await sealing(spaceId);
      if (how.mode === 'refused') {
        refused = {
          data: null,
          error: how.error,
          transient: how.transient,
          ...(how.transient && how.reason ? { waiting: how.error } : {}),
        };
        return { data: null, error: null };
      }
      if (how.mode === 'plain') {
        return replyTo
          ? supabase.rpc('send_reply', { ...args, p_reply_to: replyTo })
          : supabase.rpc('send_message', args);
      }
      const { sealer } = how;
      return supabase.rpc('send_sealed', {
        p_space: spaceId,
        p_client_id: clientId,
        p_kind: itemId ? 'sticker' : 'text',
        p_sealed: sealer.seal(
          { table: 'messages', spaceId, itemId: clientId },
          1,
          itemId ? { sticker: itemId } : { text: body },
        ),
        p_sender_key: sealer.senderKey,
        p_recipient_key: sealer.recipientKey,
        ...(replyTo ? { p_reply_to: replyTo } : {}),
      });
    });
    if (refused) return refused;
    return error || !data ? failSend(error) : { data: await openOne(data), error: null };
  } catch (e) {
    return failSend(e);
  }
}

/** Both partners' delivered and read marks. */
export async function loadReceipts(spaceId: string): Promise<Result<Receipt[]>> {
  try {
    const { data, error } = await supabase
      .from('room_receipts')
      .select('*')
      .eq('space_id', spaceId);
    return error ? fail(error) : { data, error: null };
  } catch (e) {
    return fail(e);
  }
}

/**
 * The time of the newest message of my partner I have read, kept whatever my read receipts are.
 * Null when there is none; undefined when the server could not be asked.
 */
export async function loadChatMark(
  spaceId: string,
  userId: string,
): Promise<string | null | undefined> {
  try {
    const { data, error } = await supabase
      .from('room_opened')
      .select('chat_at')
      .eq('space_id', spaceId)
      .eq('user_id', userId)
      .maybeSingle();
    return error ? undefined : (data?.chat_at ?? null);
  } catch {
    return undefined;
  }
}

/** "I have read up to this message of my partner." A failure is retried by the next call. */
export async function markRoomRead(spaceId: string, messageId: string): Promise<boolean> {
  try {
    const { error } = await supabase.rpc('mark_room_read', {
      p_space: spaceId,
      p_message: messageId,
    });
    return !error;
  } catch {
    return false;
  }
}

function failDelete(e: unknown): { data: null; error: string } {
  return {
    data: null,
    error: roomErrorMessage(e as { message?: string }, 'room.err.deleteFailed'),
  };
}

/** Unsends my message for both, through `unsend_message()`, which enforces the time limit. */
export async function unsendMessage(messageId: string): Promise<Result<Message>> {
  try {
    const { data, error } = await supabase.rpc('unsend_message', { p_message: messageId });
    return error ? failDelete(error) : { data: await openOne(data), error: null };
  } catch (e) {
    return failDelete(e);
  }
}

/** Changes the text of my message, through `edit_message()`, which enforces the time limit. */
export async function editMessage(messageId: string, body: string): Promise<Result<Message>> {
  const failEdit = (e: unknown) => ({
    data: null,
    error: editErrorMessage(e as { message?: string }),
  });
  try {
    if (!cryptoSupported()) {
      const { data, error } = await supabase.rpc('edit_message', {
        p_message: messageId,
        p_body: body,
      });
      return error ? failEdit(error) : { data, error: null };
    }
    const { data: row, error: readError } = await supabase
      .from('messages')
      .select('*')
      .eq('id', messageId)
      .single();
    if (readError) return failEdit(readError);
    // The words it already has: nothing to do, as the server answers for a plain message.
    const now = await openOne(row);
    if (!now.unreadable && now.body === body.trim()) return { data: now, error: null };
    let refused: string | null = null;
    const { data, error } = await retryStale(async () => {
      const how = await sealing(row.space_id);
      if (how.mode === 'refused') {
        refused = how.error;
        return { data: null, error: null };
      }
      if (how.mode === 'plain') {
        return supabase.rpc('edit_message', { p_message: messageId, p_body: body });
      }
      const { sealer } = how;
      const rev = row.rev + 1;
      return supabase.rpc('edit_sealed_message', {
        p_message: messageId,
        p_sealed: sealer.seal(
          { table: 'messages', spaceId: row.space_id, itemId: row.client_id },
          rev,
          { text: body.trim() },
        ),
        p_sender_key: sealer.senderKey,
        p_recipient_key: sealer.recipientKey,
        p_rev: rev,
      });
    });
    if (refused) return { data: null, error: refused };
    return error || !data ? failEdit(error) : { data: await openOne(data), error: null };
  } catch (e) {
    return failEdit(e);
  }
}

/** Hides a message from me only. */
export async function deleteMessageForMe(messageId: string): Promise<Result<true>> {
  try {
    const { error } = await supabase.rpc('delete_message_for_me', { p_message: messageId });
    return error ? failDelete(error) : { data: true, error: null };
  } catch (e) {
    return failDelete(e);
  }
}

/** "My phone has the messages", for all my rooms. Silent: the next call repeats it. */
export async function markRoomsDelivered(): Promise<void> {
  try {
    // Not from a phone that cannot read them: a new key remembers this mark, and my partner
    // encrypts again only what came after it.
    if (cryptoSupported()) {
      const mine = await checkDeviceKey(await currentUserId());
      if (mine.state !== 'ready') return;
    }
    await supabase.rpc('mark_rooms_delivered');
  } catch {
    // Offline: nothing was delivered anyway.
  }
}

// supabase-js hands back the existing channel for a topic that is still open, and adding
// callbacks to a subscribed channel throws. So every subscription gets its own topic.
let subscriptionCount = 0;

/**
 * Live changes of one room, filtered by space (RLS applies on top). `onSubscribed` runs on the
 * first connection and on every reconnection: Realtime does not replay what was missed.
 */
export function subscribeToRoom(
  spaceId: string,
  handlers: {
    onMessage: (message: Message, isNew: boolean) => void;
    onReceipts: () => void;
    onReactions: () => void;
    onSubscribed: () => void;
  },
): () => void {
  const filter = `space_id=eq.${spaceId}`;
  // Sealed rows take a moment to open; they are handed on in the order they came.
  let opening: Promise<unknown> = Promise.resolve();
  let waiting = 0;
  const hand = (message: Message, isNew: boolean) => {
    if (!message.sealed && waiting === 0) return handlers.onMessage(message, isNew);
    waiting += 1;
    opening = opening
      .then(async () => handlers.onMessage(await openOne(message), isNew))
      // The server could not be asked for a key: the next sync brings the row.
      .catch(() => undefined)
      .finally(() => (waiting -= 1));
  };
  const channel: RealtimeChannel = supabase
    .channel(`room-${spaceId}-${++subscriptionCount}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages', filter },
      (payload) => hand(payload.new as Message, true),
    )
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'messages', filter },
      (payload) => hand(payload.new as Message, false),
    )
    .on('postgres_changes', { event: '*', schema: 'public', table: 'room_receipts', filter }, () =>
      handlers.onReceipts(),
    )
    // Removing a reaction is an update, so no delete event is needed.
    .on('postgres_changes', { event: '*', schema: 'public', table: 'reactions', filter }, () =>
      handlers.onReactions(),
    );
  channel.subscribe((status) => {
    if (status === 'SUBSCRIBED') handlers.onSubscribed();
  });
  return () => {
    void supabase.removeChannel(channel);
  };
}

/**
 * New messages, arrived scheduled messages and my partner's secrets (sent, opened or taken back)
 * in any of my rooms, and reconnections: when to move my delivered marks and to look again for
 * what is new.
 */
export function subscribeToIncoming(myId: string, onIncoming: () => void): () => void {
  const channel = supabase
    .channel(`room-delivery-${++subscriptionCount}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
      if ((payload.new as Message).sender_id !== myId) onIncoming();
    })
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'scheduled_arrivals' },
      (payload) => {
        if ((payload.new as { sender_id: string }).sender_id !== myId) onIncoming();
      },
    )
    .on('postgres_changes', { event: '*', schema: 'public', table: 'room_secrets' }, (payload) => {
      if ((payload.new as { sender_id?: string }).sender_id !== myId) onIncoming();
    });
  channel.subscribe((status) => {
    if (status === 'SUBSCRIBED') onIncoming();
  });
  return () => {
    void supabase.removeChannel(channel);
  };
}
