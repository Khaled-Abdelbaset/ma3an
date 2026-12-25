/**
 * PB9: tells the server what this phone has saved, so that it may remove it. It is told only
 * about what is really here: the words decrypted and written, and every file downloaded (an
 * encrypted one checked against its hash). Removal itself is switched on by the owner, per Room.
 */
import { supabase } from '@/lib/supabase';

import type { Result } from '../api';
import { openStickers } from '../stickers/photo-api';
import { loadDelivered, openRows, type Arrival } from '../scheduled/api';
import { openSounds, type RoomSound } from '../sounds/api';
import { hasContent } from '../logic';
import type { Cursor, Message } from '../types';
import { roomStore, type Scope } from './index';
import { hasFiles, keepFiles, keepSound, keepSticker } from './media';
import { fillHistory } from './sync';

/** As many as `confirm_saved()` takes at once. */
const BATCH = 200;
/** How long before a history with something missing is looked through again. */
const RECHECK_MS = 24 * 60 * 60 * 1000;

type Kind = 'message' | 'arrival' | 'sound' | 'sticker';
type Saved = { id: string; rev: number };

const arrivalKey = (id: string) => `arrival:${id}`;
const markKey = (kind: Kind, id: string) => `saved:${kind}:${id}`;

async function confirm(kind: Kind, saved: Saved[]): Promise<boolean> {
  for (let from = 0; from < saved.length; from += BATCH) {
    const some = saved.slice(from, from + BATCH);
    const { error } = await supabase.rpc('confirm_saved', {
      p_kind: kind,
      p_ids: some.map((s) => s.id),
      p_revs: some.map((s) => s.rev),
    });
    if (error) return false;
  }
  return true;
}

async function confirmMessages(scope: Scope, epoch: number): Promise<boolean> {
  const waiting = (await roomStore.unconfirmed(scope)).filter(hasContent);
  await keepFiles(scope, waiting);
  const saved: Saved[] = [];
  for (const message of waiting) {
    if (await hasFiles(scope, message)) saved.push({ id: message.id, rev: message.rev ?? 1 });
  }
  if (!(await confirm('message', saved))) return false;
  await roomStore.markConfirmed(scope, saved, epoch);
  return true;
}

/** Which of these the server has not been told about yet. */
async function unmarked(scope: Scope, kind: Kind, items: Saved[]): Promise<Saved[]> {
  const left: Saved[] = [];
  for (const item of items) {
    if ((await roomStore.getValue<number>(scope, markKey(kind, item.id))) !== item.rev) {
      left.push(item);
    }
  }
  return left;
}

async function mark(scope: Scope, kind: Kind, saved: Saved[], epoch: number): Promise<boolean> {
  const left = await unmarked(scope, kind, saved);
  if (!(await confirm(kind, left))) return false;
  for (const { id, rev } of left) {
    await roomStore.setValue(scope, markKey(kind, id), rev, epoch);
  }
  return true;
}

/**
 * Our own sounds and photo stickers: the files of both, and a mark for my partner's. Returns how
 * many cannot be opened here, or null to try again later.
 */
async function keepLibrary(scope: Scope, epoch: number): Promise<number | null> {
  const { userId, spaceId } = scope;
  const sounds = await supabase
    .from('room_sounds')
    .select('*')
    .eq('space_id', spaceId)
    .is('file_removed_at', null);
  if (sounds.error) return null;
  const stickers = await supabase
    .from('space_stickers')
    .select('*')
    .eq('space_id', spaceId)
    .is('file_removed_at', null)
    // Also the ones taken out of the tray: messages may still show them.
    .limit(1000);
  if (stickers.error) return null;
  // Opening remembers the key of each encrypted file.
  const opened: RoomSound[] = await openSounds(sounds.data);
  await openStickers(stickers.data);
  let all = true;
  let missing = 0;
  const theirSounds: Saved[] = [];
  for (const sound of opened) {
    // Its record too: without it the file cannot be found again once the server's is gone.
    await roomStore.setValue(scope, `sound:${sound.id}`, sound, epoch);
    const here = await keepSound(scope, sound, epoch).catch(() => false);
    if (sound.unreadable) missing += 1;
    else all = all && here;
    const row = sounds.data.find((s) => s.id === sound.id);
    if (here && row && row.created_by !== userId) theirSounds.push({ id: row.id, rev: row.rev });
  }
  const theirStickers: Saved[] = [];
  for (const sticker of stickers.data) {
    const here = await keepSticker(scope, sticker.id, epoch).catch(() => false);
    // A removed sticker's file may be gone already.
    all = all && (here || sticker.deleted_at !== null);
    if (here && sticker.created_by !== userId) {
      theirStickers.push({ id: sticker.id, rev: sticker.rev });
    }
  }
  const marked =
    (await mark(scope, 'sound', theirSounds, epoch)) &&
    (await mark(scope, 'sticker', theirStickers, epoch));
  return all && marked ? missing : null;
}

/** Arrived scheduled messages are kept too: the Received tab reads them from here later. */
async function keepArrivals(scope: Scope, epoch: number): Promise<number | null> {
  const theirs: Saved[] = [];
  let missing = 0;
  for (let from = 0; ; from += BATCH) {
    const { data, error } = await supabase
      .from('scheduled_arrivals')
      .select('*')
      .eq('space_id', scope.spaceId)
      .is('removed_at', null)
      .order('delivered_at', { ascending: false })
      .range(from, from + BATCH - 1);
    if (error) return null;
    for (const row of await openRows(data)) {
      if (row.unreadable) missing += 1;
      if (row.unreadable || row.body === null) continue;
      const kept = await roomStore.getValue<Arrival>(scope, arrivalKey(row.id));
      if (!kept || kept.rev !== row.rev) {
        await roomStore.setValue(scope, arrivalKey(row.id), row, epoch);
      }
      // Written and readable back, or it is not saved.
      if (!(await roomStore.getValue(scope, arrivalKey(row.id)))) return null;
      if (row.sender_id !== scope.userId) theirs.push({ id: row.id, rev: row.rev });
    }
    if (data.length < BATCH) {
      return (await mark(scope, 'arrival', theirs, epoch)) ? missing : null;
    }
  }
}

/**
 * "This phone has the whole Room", which the owner needs from both before switching removal on.
 * What the server still holds and this phone cannot open is counted as missing.
 */
async function confirmHistory(scope: Scope, epoch: number, unopened: number): Promise<void> {
  const checked = await roomStore.getValue<{ at: number; missing: number }>(scope, 'history');
  if (checked && (checked.missing === 0 || Date.now() - checked.at < RECHECK_MS)) return;
  if (!(await fillHistory(scope))) return;

  let missing = unopened;
  let cursor: Cursor | null = null;
  for (;;) {
    const page: Message[] = await roomStore.page(scope, cursor, BATCH);
    if (epoch !== roomStore.epoch()) return;
    await keepFiles(scope, page);
    for (const message of page) {
      if (message.deleted_at || message.removed_at) continue;
      if (message.unreadable) missing += 1;
      else if (!(await hasFiles(scope, message))) {
        // A record the server no longer has (a cleared voice note) is nothing to lose.
        if (!(await goneOnServer(message))) return;
      }
    }
    if (page.length < BATCH) break;
    const last: Message = page[page.length - 1];
    cursor = { createdAt: last.created_at, id: last.id };
  }
  const { error } = await supabase.rpc('confirm_history_saved', {
    p_space: scope.spaceId,
    p_missing: missing,
  });
  if (!error) await roomStore.setValue(scope, 'history', { at: Date.now(), missing }, epoch);
}

/** True only when the server answers that it has no file record for this message. */
async function goneOnServer(message: Message): Promise<boolean> {
  const id = message.item_id ?? '';
  const table = message.kind === 'sound' ? 'room_sounds' : 'room_media';
  if (message.kind !== 'sound' && message.kind !== 'photo' && message.kind !== 'voice') {
    return false;
  }
  const { data, error } = await supabase.from(table).select('id').eq('id', id.replace(/^u\//, ''));
  return !error && data.length === 0;
}

const running = new Map<string, Promise<void>>();

/** Brings the copy up to what may be confirmed, and confirms it. Never throws. */
export function settle(scope: Scope): Promise<void> {
  const key = `${scope.userId}:${scope.spaceId}`;
  let current = running.get(key);
  if (!current) {
    const run = async () => {
      if (!(await roomStore.isAvailable())) return;
      await fillHistory(scope);
      const epoch = roomStore.epoch();
      const library = await keepLibrary(scope, epoch);
      const arrivals = await keepArrivals(scope, epoch);
      const messages = await confirmMessages(scope, epoch);
      if (library !== null && arrivals !== null && messages) {
        await confirmHistory(scope, epoch, library + arrivals);
      }
    };
    // Offline, or a server without these yet: tried again at the next sync.
    current = run()
      .catch(() => undefined)
      .finally(() => running.delete(key));
    running.set(key, current);
  }
  return current;
}

/** The Received tab: the server's list, with the phone's words where the server's are gone. */
export async function deliveredMessages(scope: Scope): Promise<Result<Arrival[]>> {
  const result = await loadDelivered(scope.spaceId);
  if (!(await roomStore.isAvailable())) return result;
  const kept = await roomStore.values<Arrival>(scope, arrivalKey(''));
  const byId = new Map(kept.map((k) => [k.value.id, k.value]));
  if (result.data) {
    const rows = result.data.map((row) =>
      row.removed_at ? { ...row, body: byId.get(row.id)?.body ?? null } : row,
    );
    return { data: rows, error: null };
  }
  if (byId.size === 0) return result;
  const rows = [...byId.values()].sort(
    (a, b) => Date.parse(b.delivered_at) - Date.parse(a.delivered_at),
  );
  return { data: rows.slice(0, 50), error: null };
}
