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
import { loadChanges, loadHides, loadMessagesSince, SYNC_PAGE } from './api';
import { roomStore, type Scope } from './index';
import { mediaKey, voiceFile } from './row';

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
    message.removed_at,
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

const newsListeners = new Set<(scope: Scope) => void>();

/**
 * Told as soon as new messages are in the copy, while the sync still asks for edits, hides and
 * pins: the open chat must not wait for those to show what has arrived (V7-5).
 */
export function onNewsKept(listener: (scope: Scope) => void): () => void {
  newsListeners.add(listener);
  return () => void newsListeners.delete(listener);
}

async function keepNews(scope: Scope, rows: Message[], epoch: number) {
  await roomStore.saveMessages(scope, rows, epoch);
  if (rows.length > 0) newsListeners.forEach((listener) => listener(scope));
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
    await keepNews(scope, first.data, epoch);
    note(first.data);
    if (first.data.length < PAGE_SIZE) await roomStore.setValue(scope, 'complete', true, epoch);
    // An empty Room counts from the beginning, so whatever comes next is fetched whole.
    const from = first.data[0]?.created_at ?? new Date(SLACK_MS).toISOString();
    await roomStore.setValue(scope, 'newest', from, epoch);
  } else {
    const arrived = await inPages(
      (from) => loadMessagesSince(spaceId, before(newest), from),
      async (rows) => {
        await keepNews(scope, rows, epoch);
        note(rows);
        await roomStore.setValue(scope, 'newest', rows[rows.length - 1].created_at, epoch);
      },
    );
    if (!arrived) return false;
    const since = before(seen ?? newest);
    // Neither depends on the other; together they hold up the next sync for less long.
    const [changed, hidden] = await Promise.all([
      inPages(
        (from) => loadChanges(spaceId, since, from),
        async (rows) => {
          await roomStore.updateMessages(scope, rows, epoch);
          note(rows);
        },
      ),
      inPages(
        (from) => loadHides(since, from),
        (ids) => roomStore.removeMessages(scope, ids, epoch),
      ),
    ]);
    if (!changed || !hidden) return false;
  }

  const pins = await loadPins(spaceId);
  if (pins.data) await roomStore.setPins(scope, pins.data, epoch);
  if (top) await roomStore.setValue(scope, 'seen', top, epoch);
  return true;
}

/**
 * "Clean old voice notes", tapped on this phone: its own copies older than a month go too.
 *
 * Only that tap removes them. A record the server no longer has is never read as "delete it": the
 * server removes delivered items (PB9), and then the phone's copy is the only one.
 */
export async function dropOldVoiceNotes(scope: Scope, now: number = Date.now()): Promise<void> {
  const kept = await roomStore.values<{ kind: string; created_at: string }>(scope, 'media:');
  for (const { key, value } of kept) {
    if (value.kind !== 'voice' || now - Date.parse(value.created_at) <= VOICE_CLEANUP_AGE_MS) {
      continue;
    }
    await roomStore.removeFile(scope, voiceFile(scope.spaceId, key.slice(mediaKey('').length)));
    await roomStore.removeValue(scope, key);
  }
}

/** A page of the server's history for the backfill. */
const FILL_PAGE = 100;

async function fill(scope: Scope): Promise<boolean> {
  if (await roomStore.getValue<boolean>(scope, 'complete')) return true;
  // The run must reach the newest message first, or walking back could leave a gap.
  if (!(await roomStore.getValue<string>(scope, 'newest')) && !(await syncRoom(scope))) {
    return false;
  }
  const epoch = roomStore.epoch();
  // Its own place, not the oldest message held: that one may sit behind a gap (a restore).
  let cursor = await roomStore.getValue<Cursor>(scope, 'filled');
  while (epoch === roomStore.epoch()) {
    if (await roomStore.getValue<boolean>(scope, 'complete')) return true;
    const older = await loadMessages(scope.spaceId, cursor, FILL_PAGE);
    if (!older.data) return false;
    await roomStore.saveMessages(scope, older.data, epoch);
    if (older.data.length < FILL_PAGE) {
      await roomStore.setValue(scope, 'complete', true, epoch);
      return true;
    }
    const last = older.data[older.data.length - 1];
    cursor = { createdAt: last.created_at, id: last.id };
    await roomStore.setValue(scope, 'filled', cursor, epoch);
  }
  return false;
}

const filling = new Map<string, Promise<boolean>>();

/**
 * PB6: brings the whole history into the copy, so that search and the photos screen see all of
 * it. Resumes where it stopped. True once everything is here.
 */
export function fillHistory(scope: Scope): Promise<boolean> {
  const key = `${scope.userId}:${scope.spaceId}`;
  let current = filling.get(key);
  if (!current) {
    current = fill(scope)
      .catch(() => false)
      .finally(() => filling.delete(key));
    filling.set(key, current);
  }
  return current;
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
