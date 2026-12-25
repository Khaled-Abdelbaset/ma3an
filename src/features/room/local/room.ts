/** PB2: the chat's side of the copy: my Room, a sync that also fetches files, and live rows. */
import { loadMessages, type Result as ChatResult } from '../api';
import { loadPhotos } from '../media/photos-api';
import { loadAround, searchMessages } from '../search/api';
import { CONTEXT_NEWER, CONTEXT_OLDER, SEARCH_PAGE } from '../search/logic';
import { loadStarred } from '../stars/api';
import { roomErrorMessage } from '../errors';
import { PAGE_SIZE } from '../logic';
import type { MyRoom } from '../my-room';
import type { Cursor, Message } from '../types';
import { supabase } from '@/lib/supabase';
import { loadMessagesById, loadPins } from '../reply/api';
import { loadMyRoom, type Result } from '../room-api';
import { roomStore, type Scope } from './index';
import { keepFiles } from './media';
import { foldSearch, hasContent } from './row';
import { settle } from './saved';
import { fillHistory, readPage, syncRoom } from './sync';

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
  // Not waited for: the words are shown while the pictures and the older history come.
  void keepFiles(scope, rows);
  if (cursor === null) void settle(scope);
  return { data: rows, error: null };
}

const unreachable = () => ({
  data: null,
  error: roomErrorMessage({ message: 'network' }),
});

/**
 * A list made from the whole history. An empty answer from a copy that is not whole yet, with
 * the server out of reach, is "cannot tell", not "there is nothing".
 */
async function fromHistory(
  scope: Scope,
  read: () => Promise<Message[]>,
): Promise<ChatResult<Message[]>> {
  const complete = await fillHistory(scope);
  const rows = await read();
  return rows.length === 0 && !complete ? unreachable() : { data: rows, error: null };
}

/**
 * One page of matching text messages, newest first. The server cannot read sealed words, so the
 * search runs on the phone; a build that keeps no copy asks the server, which finds plain ones.
 */
export async function searchPage(
  scope: Scope,
  term: string,
  before: Cursor | null,
): Promise<ChatResult<Message[]>> {
  if (!(await roomStore.isAvailable())) return searchMessages(scope.spaceId, term, before);
  const words = foldSearch(term.trim());
  return fromHistory(scope, () => roomStore.search(scope, words, before, SEARCH_PAGE));
}

/** One page of photo messages, newest first. */
export async function photosPage(
  scope: Scope,
  before: Cursor | null,
): Promise<ChatResult<Message[]>> {
  if (!(await roomStore.isAvailable())) return loadPhotos(scope.spaceId, before);
  // News first: a photo may have arrived or been unsent while the chat was closed.
  if (before === null) await syncRoom(scope);
  return fromHistory(scope, () => roomStore.photos(scope, before, PAGE_SIZE));
}

/** The chat around one message, newest first. */
export async function aroundMessage(scope: Scope, target: Message): Promise<ChatResult<Message[]>> {
  if (!(await roomStore.isAvailable())) return loadAround(scope.spaceId, target);
  const kept = await roomStore.around(scope, target, CONTEXT_OLDER, CONTEXT_NEWER);
  const at = kept.findIndex((m) => m.id === target.id);
  // Enough before it, or nothing older exists.
  const whole =
    at >= 0 &&
    (kept.length - at > CONTEXT_OLDER ||
      (await roomStore.getValue<boolean>(scope, 'complete')) === true);
  if (whole) return { data: kept, error: null };
  const server = await loadAround(scope.spaceId, target);
  if (server.data) return { data: await preferKept(scope, server.data), error: null };
  return at >= 0 ? { data: kept, error: null } : server;
}

/** The server's rows, with the phone's one wherever the server's cannot be shown. */
async function preferKept(scope: Scope, rows: Message[]): Promise<Message[]> {
  const unshown = rows.filter((m) => !m.deleted_at && !hasContent(m)).map((m) => m.id);
  if (unshown.length === 0) return rows;
  const kept = new Map((await roomStore.byIds(scope, unshown)).map((m) => [m.id, m]));
  return rows.map((m) => {
    const held = kept.get(m.id);
    if (!held || !hasContent(held)) return m;
    return { ...held, pinned_at: m.pinned_at, pinned_by: m.pinned_by };
  });
}

/** The pinned messages, newest pin first. The server says which; offline, the copy does. */
export async function pinnedMessages(scope: Scope): Promise<ChatResult<Message[]>> {
  const epoch = roomStore.epoch();
  const result = await loadPins(scope.spaceId);
  if (!(await roomStore.isAvailable())) return result;
  if (result.data) {
    await roomStore.setPins(scope, result.data, epoch);
    return { data: await preferKept(scope, result.data), error: null };
  }
  const kept = await roomStore.pinned(scope);
  return kept.length > 0 ? { data: kept, error: null } : result;
}

/** My starred messages, latest star first. The server keeps which; offline, the last answer. */
export async function starredMessages(scope: Scope): Promise<ChatResult<Message[]>> {
  const epoch = roomStore.epoch();
  const result = await loadStarred(scope.spaceId);
  if (!(await roomStore.isAvailable())) return result;
  if (result.data) {
    const ids = result.data.map((m) => m.id);
    await roomStore.setValue(scope, 'stars', ids, epoch);
    return { data: await preferKept(scope, result.data), error: null };
  }
  const ids = await roomStore.getValue<string[]>(scope, 'stars');
  if (!ids) return result;
  const kept = new Map((await roomStore.byIds(scope, ids)).map((m) => [m.id, m]));
  const rows = ids.flatMap((id) => kept.get(id) ?? []);
  return rows.length > 0 || ids.length === 0 ? { data: rows, error: null } : result;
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
  if (!(await syncRoom(scope))) return;
  void keepFiles(scope, await roomStore.page(scope, null, PAGE_SIZE));
  void settle(scope);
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
