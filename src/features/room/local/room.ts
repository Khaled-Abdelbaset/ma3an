/** PB2: the chat's side of the copy: my Room, a sync that also fetches files, and live rows. */
import { loadMessages, type Result as ChatResult } from '../api';
import { roomErrorMessage } from '../errors';
import { PAGE_SIZE } from '../logic';
import type { MyRoom } from '../my-room';
import type { Cursor, Message } from '../types';
import { supabase } from '@/lib/supabase';
import { loadMessagesById } from '../reply/api';
import { loadMyRoom, type Result } from '../room-api';
import { roomStore, type Scope } from './index';
import { keepFiles } from './media';
import { readPage, syncRoom } from './sync';

/** What is about the account and not one Room lives under the empty space. */
const account = (userId: string): Scope => ({ userId, spaceId: '' });

/**
 * My Room, from the server, or as last seen when the server cannot be asked: without it the chat
 * could not be opened offline. The server saying "another" or "none" removes the old copy.
 */
export async function loadMyRoomKept(userId: string): Promise<Result<MyRoom | null>> {
  const epoch = roomStore.epoch();
  const result = await loadMyRoom(userId);
  if (result.error !== null) {
    const kept = await roomStore.getValue<MyRoom>(account(userId), 'myRoom');
    return kept ? { data: kept, error: null } : result;
  }
  // "No Room" is only believed from a signed-in request: without a session RLS shows nothing.
  if (!result.data) {
    const { data } = await supabase.auth.getSession();
    if (data.session?.user.id !== userId) return result;
  }
  await roomStore.setValue(account(userId), 'myRoom', result.data, epoch);
  await roomStore.keepOnlyRoom(userId, result.data?.id ?? null);
  return result;
}

/** A page for the chat, from the copy; from the server in a build that cannot keep one. */
export async function chatPage(
  scope: Scope,
  cursor: Cursor | null,
): Promise<ChatResult<Message[]>> {
  if (!(await roomStore.isAvailable())) return loadMessages(scope.spaceId, cursor);
  const rows = await readPage(scope, cursor);
  // Nothing to show and the server cannot be asked.
  if (!rows) return { data: null, error: roomErrorMessage({ message: 'network' }) };
  // Not waited for: the words are shown while the pictures come.
  void keepFiles(scope, rows);
  return { data: rows, error: null };
}

/** Quoted messages: from the copy, and the ones it does not hold from the server. */
export async function quotedMessages(scope: Scope, ids: string[]): Promise<ChatResult<Message[]>> {
  const kept = await roomStore.byIds(scope, ids);
  const held = new Set(kept.map((m) => m.id));
  const missing = ids.filter((id) => !held.has(id));
  if (missing.length === 0) return { data: kept, error: null };
  // Not saved: an old quoted message alone would leave a gap before it in the copy.
  const older = await loadMessagesById(scope.spaceId, missing);
  if (older.data) return { data: [...kept, ...older.data], error: null };
  return kept.length > 0 ? { data: kept, error: null } : older;
}

/** A message just arrived while the chat was closed: bring the copy up to date. */
export async function syncMyRoom(userId: string): Promise<void> {
  if (!(await roomStore.isAvailable())) return;
  const room = await roomStore.getValue<MyRoom>(account(userId), 'myRoom');
  if (!room) return;
  const scope = { userId, spaceId: room.id };
  if (await syncRoom(scope)) void keepFiles(scope, await roomStore.page(scope, null, PAGE_SIZE));
}

/** Rows this phone just received or changed: a live event, or the answer to my own action. */
export function keepMessage(scope: Scope, message: Message, isNew: boolean): void {
  const epoch = roomStore.epoch();
  if (!isNew) return void roomStore.updateMessages(scope, [message], epoch);
  void (async () => {
    // Before the first sync, one row on its own could leave a gap behind it: the sync brings it.
    if (!(await roomStore.getValue(scope, 'newest'))) return;
    await roomStore.saveMessages(scope, [message], epoch);
    await keepFiles(scope, [message]);
  })();
}

export function forgetMessage(scope: Scope, messageId: string): void {
  void roomStore.removeMessages(scope, [messageId], roomStore.epoch());
}
