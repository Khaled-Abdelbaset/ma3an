/**
 * PB2: fills the phone's copy from the server. This is the only way server rows get into it, so
 * it is where end-to-end decryption will sit when there is one.
 *
 * What the copy holds is one unbroken run of the chat: forward from the last message a sync
 * fetched (`newest`), and backwards only page by page from the oldest one held. Live events may
 * add a newer message at once, but they do not move `newest`, so nothing in between is skipped.
 */
import { loadMessages } from '../api';
import { PAGE_SIZE } from '../logic';
import { loadPins } from '../reply/api';
import type { Cursor, Message } from '../types';
import { loadChanges, loadHides, loadKept, loadMessagesSince, SYNC_PAGE } from './api';
import { roomStore, type Scope } from './index';
import { mediaKey, soundFile, soundKey, voiceFile } from './row';

/** Asked again this far back: a row can be committed a little after its time. */
const SLACK_MS = 5 * 60 * 1000;
/** `clean_old_voice_notes` removes voice notes older than this. */
const VOICE_CLEANUP_AGE_MS = 30 * 24 * 60 * 60 * 1000;

const before = (iso: string) => new Date(Date.parse(iso) - SLACK_MS).toISOString();

function latest(current: string | null, message: Message): string {
  return [
    message.created_at,
    message.edited_at,
    message.deleted_at,
    message.resealed_at,
  ].reduce<string>(
    (top, time) => (time && (!top || Date.parse(time) > Date.parse(top)) ? time : top),
    current ?? '',
  );
}

async function inPages<T>(
  load: (from: number) => Promise<{ data: T[] | null; error: string | null }>,
  keep: (rows: T[]) => Promise<void>,
): Promise<boolean> {
  for (let from = 0; ; from += SYNC_PAGE) {
    const page = await load(from);
    if (!page.data) return false;
    if (page.data.length > 0) await keep(page.data);
    if (page.data.length < SYNC_PAGE) return true;
  }
}

/** False when the server could not be asked for all of it; the next sync picks up from there. */
async function run(scope: Scope): Promise<boolean> {
  const epoch = roomStore.epoch();
  const { spaceId } = scope;
  const newest = await roomStore.getValue<string>(scope, 'newest');
  const seen = await roomStore.getValue<string>(scope, 'seen');
  let top = seen;
  const note = (rows: Message[]) => {
    for (const m of rows) top = latest(top, m);
  };

  if (!newest) {
    const first = await loadMessages(spaceId, null);
    if (!first.data) return false;
    await roomStore.saveMessages(scope, first.data, epoch);
    note(first.data);
    if (first.data.length < PAGE_SIZE) await roomStore.setValue(scope, 'complete', true, epoch);
    // An empty Room counts from the beginning, so whatever comes next is fetched whole.
    const from = first.data[0]?.created_at ?? new Date(SLACK_MS).toISOString();
    await roomStore.setValue(scope, 'newest', from, epoch);
  } else {
    const arrived = await inPages(
      (from) => loadMessagesSince(spaceId, before(newest), from),
      async (rows) => {
        await roomStore.saveMessages(scope, rows, epoch);
        note(rows);
        await roomStore.setValue(scope, 'newest', rows[rows.length - 1].created_at, epoch);
      },
    );
    if (!arrived) return false;
    const since = before(seen ?? newest);
    const changed = await inPages(
      (from) => loadChanges(spaceId, since, from),
      async (rows) => {
        await roomStore.updateMessages(scope, rows, epoch);
        note(rows);
      },
    );
    const hidden = await inPages(
      (from) => loadHides(since, from),
      (ids) => roomStore.removeMessages(scope, ids, epoch),
    );
    if (!changed || !hidden) return false;
  }

  const pins = await loadPins(spaceId);
  if (pins.data) await roomStore.setPins(scope, pins.data, epoch);
  if (top) await roomStore.setValue(scope, 'seen', top, epoch);
  await dropRemovedFiles(scope);
  return true;
}

/**
 * Two things are removed on the server without the message changing: old voice notes (one tap on
 * the storage screen, "removed for both of you") and a sound its maker deleted. They go here too.
 *
 * PB9 note: this reads a missing server record as "delete it". Before the server starts removing
 * delivered items, that removal must be told apart from these two.
 */
export async function dropRemovedFiles(scope: Scope, now: number = Date.now()): Promise<void> {
  const voices = await roomStore.values<{ kind: string; created_at: string }>(scope, 'media:');
  const old = voices
    .filter(
      (v) =>
        v.value.kind === 'voice' && now - Date.parse(v.value.created_at) > VOICE_CLEANUP_AGE_MS,
    )
    .map((v) => v.key.slice(mediaKey('').length));
  for (const id of await gone('room_media', old)) {
    await roomStore.removeFile(scope, voiceFile(scope.spaceId, id));
    await roomStore.removeValue(scope, mediaKey(id));
  }

  const sounds = await roomStore.values<{ format: string }>(scope, 'sound:');
  const byId = new Map(sounds.map((s) => [s.key.slice(soundKey('').length), s.value]));
  for (const id of await gone('room_sounds', [...byId.keys()])) {
    await roomStore.removeFile(scope, soundFile(scope.spaceId, id, byId.get(id)!.format));
    await roomStore.removeValue(scope, soundKey(id));
  }
}

async function gone(table: 'room_media' | 'room_sounds', ids: string[]): Promise<string[]> {
  const missing: string[] = [];
  for (let from = 0; from < ids.length; from += SYNC_PAGE) {
    const some = ids.slice(from, from + SYNC_PAGE);
    const kept = await loadKept(table, some);
    if (!kept.data) break;
    const there = new Set(kept.data);
    missing.push(...some.filter((id) => !there.has(id)));
  }
  return missing;
}

const running = new Map<string, { now: Promise<boolean>; next: Promise<boolean> | null }>();

/**
 * One sync of a Room at a time. A call while one runs gets the run after it, because the running
 * one may have asked before what the caller knows about.
 */
export function syncRoom(scope: Scope): Promise<boolean> {
  const key = `${scope.userId}:${scope.spaceId}`;
  const current = running.get(key);
  if (current) {
    current.next ??= current.now.then(() => syncRoom(scope));
    return current.next;
  }
  const entry = { now: Promise.resolve(false), next: null as Promise<boolean> | null };
  entry.now = run(scope)
    .catch(() => false)
    .finally(() => running.delete(key));
  running.set(key, entry);
  return entry.now;
}

/**
 * One page of the chat, newest first, from the copy. The first page asks the server for news
 * first; an older page that is not all here yet is fetched and kept. Offline it returns what it
 * has, and fails only when it has nothing to show and cannot tell that there is nothing.
 */
export async function readPage(scope: Scope, cursor: Cursor | null): Promise<Message[] | null> {
  const epoch = roomStore.epoch();
  const synced = cursor === null ? await syncRoom(scope) : false;
  let rows = await roomStore.page(scope, cursor, PAGE_SIZE);
  if (rows.length === PAGE_SIZE) return rows;
  if (await roomStore.getValue<boolean>(scope, 'complete')) return rows;

  const oldest = rows[rows.length - 1];
  const from = oldest ? { createdAt: oldest.created_at, id: oldest.id } : cursor;
  // Nothing held and the first sync failed: the server cannot be asked.
  if (!from && !synced) return null;
  const older = await loadMessages(scope.spaceId, from);
  if (!older.data) return rows.length > 0 || synced ? rows : null;
  await roomStore.saveMessages(scope, older.data, epoch);
  if (older.data.length < PAGE_SIZE) await roomStore.setValue(scope, 'complete', true, epoch);
  return roomStore.page(scope, cursor, PAGE_SIZE);
}
