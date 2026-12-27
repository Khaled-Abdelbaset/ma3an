/**
 * The sit-down's server side (docs/SIT_DOWN_PLAN.md). Everything said is sealed with the Room key
 * before it leaves the phone. What the partner may not see yet is simply not sent to this phone:
 * row level security decides, not this file.
 */
import type { SealedFile } from '@/features/crypto/envelope';
import { newClientId } from '@/features/room/logic';
import { roomStore } from '@/features/room/local';
import { mediaLink, uploadMedia } from '@/features/room/media/api';
import { shrinkPhoto } from '@/features/room/media/pick-photo';
import { keepSealedFile, sealBytes } from '@/features/room/sealed/files';
import { forgetRoomState, openRoomRow, roomWriter } from '@/features/room/sealed/room-seal';
import { currentUserId } from '@/features/room/sealed/sealing';
import { t } from '@/i18n';
import { toLocalDateString } from '@/lib/date';
import { supabase } from '@/lib/supabase';

import { followingSitDay, nextSitDay } from './logic';
import type {
  ItemValue,
  MediaKind,
  SitCycle,
  SitDown,
  SitItem,
  SitPromise,
  SitSettings,
  Slot,
} from './types';

const BUCKET = 'room-sitdown';

export type Result<T> = { data: T; error: null } | { data: null; error: string };

const ERRORS = {
  not_switched: 'sit.errNotReady',
  no_partner: 'sit.errNoPartner',
  already_shown: 'sit.errShown',
  not_your_turn: 'sit.errTurn',
  card_open: 'sit.errTurn',
  already_started: 'sit.errStarted',
  no_cycle: 'sit.errMoved',
  ended: 'sit.errMoved',
  too_large: 'sit.errFile',
  storage_full: 'sit.errFull',
  too_many: 'sit.errTooMany',
  rate_limited: 'sit.errTooMany',
} as const;

function errorText(e: unknown): string {
  const message = (e as { message?: string } | null)?.message ?? '';
  const known = Object.entries(ERRORS).find(([code]) => message.includes(code));
  return t(known ? known[1] : 'sit.errGeneric');
}

const fail = (e: unknown): { data: null; error: string } => ({ data: null, error: errorText(e) });

const CYCLE_COLUMNS =
  'id, space_id, due_day, planned_day, moved_by, started_at, started_by, ended_at, turn, card_id, done_users, rev, created_at';
const ITEM_COLUMNS =
  'id, cycle_id, author_id, slot, day, shared, sealed, epoch, media_kind, shown_at, later_at, settled_at, created_at';
const PROMISE_COLUMNS = 'id, cycle_id, item_id, owner_id, sealed, epoch, done_at, created_at';

type CycleRow = {
  id: string;
  space_id: string;
  due_day: string;
  planned_day: string;
  moved_by: string | null;
  started_at: string | null;
  started_by: string | null;
  ended_at: string | null;
  turn: string | null;
  card_id: string | null;
  done_users: string[];
  rev: number;
  created_at: string;
};

type ItemRow = {
  id: string;
  cycle_id: string;
  author_id: string;
  slot: string;
  day: string;
  shared: boolean;
  sealed: string;
  epoch: number;
  media_kind: string | null;
  shown_at: string | null;
  later_at: string | null;
  settled_at: string | null;
  created_at: string;
};

type PromiseRow = {
  id: string;
  cycle_id: string;
  item_id: string | null;
  owner_id: string | null;
  sealed: string;
  epoch: number;
  done_at: string | null;
  created_at: string;
};

const cycleOf = (row: CycleRow): SitCycle => ({
  id: row.id,
  dueDay: row.due_day,
  plannedDay: row.planned_day,
  movedBy: row.moved_by,
  startedAt: row.started_at,
  startedBy: row.started_by,
  endedAt: row.ended_at,
  turn: row.turn,
  cardId: row.card_id,
  doneUsers: row.done_users,
  rev: row.rev,
  createdAt: row.created_at,
});

async function itemOf(spaceId: string, userId: string, row: ItemRow): Promise<SitItem> {
  return {
    id: row.id,
    cycleId: row.cycle_id,
    authorId: row.author_id,
    mine: row.author_id === userId,
    slot: row.slot as Slot,
    day: row.day,
    shared: row.shared,
    shownAt: row.shown_at,
    laterAt: row.later_at,
    settledAt: row.settled_at,
    createdAt: row.created_at,
    mediaKind: row.media_kind as MediaKind | null,
    value: await openRoomRow<ItemValue>(spaceId, 'sit_items', row.id, row),
  };
}

async function promiseOf(spaceId: string, row: PromiseRow): Promise<SitPromise> {
  const value = await openRoomRow<{ text: string }>(spaceId, 'sit_promises', row.id, row);
  return {
    id: row.id,
    cycleId: row.cycle_id,
    itemId: row.item_id,
    ownerId: row.owner_id,
    text: value?.text ?? null,
    doneAt: row.done_at,
    createdAt: row.created_at,
  };
}

async function loadSettings(spaceId: string): Promise<SitSettings | null> {
  const { data, error } = await supabase
    .from('sit_settings')
    .select('day_of_month, sealed, epoch')
    .eq('space_id', spaceId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const value = await openRoomRow<{ title: string }>(spaceId, 'sit_settings', spaceId, data);
  return { dayOfMonth: data.day_of_month, title: value?.title ?? null };
}

/** The open month and the one before it. */
async function loadCycles(spaceId: string) {
  const open = await supabase
    .from('sit_cycles')
    .select(CYCLE_COLUMNS)
    .eq('space_id', spaceId)
    .is('ended_at', null)
    .maybeSingle();
  if (open.error) throw open.error;
  // Only a month that was really sat: one closed for a new pair has no start.
  const last = await supabase
    .from('sit_cycles')
    .select(CYCLE_COLUMNS)
    .eq('space_id', spaceId)
    .not('started_at', 'is', null)
    .not('ended_at', 'is', null)
    .order('ended_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (last.error) throw last.error;
  return {
    cycle: open.data ? cycleOf(open.data as CycleRow) : null,
    previous: last.data ? cycleOf(last.data as CycleRow) : null,
  };
}

async function loadItems(spaceId: string, userId: string, cycleId: string): Promise<SitItem[]> {
  const { data, error } = await supabase
    .from('sit_items')
    .select(ITEM_COLUMNS)
    .eq('cycle_id', cycleId)
    .order('day')
    .order('created_at')
    .limit(700);
  if (error) throw error;
  return Promise.all((data as ItemRow[]).map((row) => itemOf(spaceId, userId, row)));
}

/** The open items of the past and the promises of `cycleId`. */
async function loadPromises(spaceId: string, cycleId: string | null): Promise<SitPromise[]> {
  let query = supabase.from('sit_promises').select(PROMISE_COLUMNS).eq('space_id', spaceId);
  query = cycleId ? query.or(`cycle_id.eq.${cycleId},done_at.is.null`) : query.is('done_at', null);
  const { data, error } = await query.order('created_at').limit(100);
  if (error) throw error;
  return Promise.all((data as PromiseRow[]).map((row) => promiseOf(spaceId, row)));
}

/** Everything the sit-down screens need. Opens this month's cycle when the setup is done. */
export async function loadSitDown(spaceId: string): Promise<Result<SitDown>> {
  try {
    const userId = await currentUserId();
    const settings = await loadSettings(spaceId);
    let { cycle, previous } = await loadCycles(spaceId);
    if (settings && !cycle) {
      const { data, error } = await supabase.rpc('open_sit_cycle', {
        p_space: spaceId,
        p_id: newClientId(),
        p_due: nextSitDay(settings.dayOfMonth, toLocalDateString()),
      });
      // Alone in the Room there is no month yet, only the settings.
      if (error && !error.message.includes('no_partner')) throw error;
      if (data) cycle = cycleOf(data as unknown as CycleRow);
    }
    const items = cycle ? await loadItems(spaceId, userId, cycle.id) : [];
    const letters = previous
      ? (await loadItems(spaceId, userId, previous.id)).filter(
          (item) => item.slot === 'letter' && item.shownAt,
        )
      : [];
    const promises = await loadPromises(spaceId, previous?.id ?? null);
    return {
      data: { userId, settings, cycle, previous, items, letters, promises },
      error: null,
    };
  } catch (e) {
    return fail(e);
  }
}

/** The open month's day, without opening anything sealed: what home may know. */
export async function loadOpenDay(spaceId: string) {
  const { data, error } = await supabase
    .from('sit_cycles')
    .select('planned_day, started_at')
    .eq('space_id', spaceId)
    .is('ended_at', null)
    .maybeSingle();
  // Home stays quiet about a card it cannot fill.
  if (error || !data) return null;
  return { plannedDay: data.planned_day, started: !!data.started_at };
}

export type SitReminderSource = {
  spaceId: string;
  userId: string;
  title: string | null;
  cycle: SitCycle | null;
  previous: SitCycle | null;
  promises: SitPromise[];
};

/** For the phone's reminders: the sit-down of every Room I am in. RLS limits it to mine. */
export async function loadSitReminderSources(): Promise<Result<SitReminderSource[]>> {
  try {
    const { data, error } = await supabase.from('sit_settings').select('space_id');
    // A server without the sit-down yet must not silence the other reminders.
    if (error?.code === 'PGRST205' || error?.code === '42P01') return { data: [], error: null };
    if (error) throw error;
    const userId = await currentUserId();
    const sources: SitReminderSource[] = [];
    for (const { space_id: spaceId } of data) {
      const settings = await loadSettings(spaceId);
      const { cycle, previous } = await loadCycles(spaceId);
      const promises = await loadPromises(spaceId, previous?.id ?? null);
      sources.push({
        spaceId,
        userId,
        title: settings?.title ?? null,
        cycle,
        previous,
        promises,
      });
    }
    return { data: sources, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** The months already sat, newest first. */
export async function loadPastCycles(spaceId: string): Promise<Result<SitCycle[]>> {
  try {
    const { data, error } = await supabase
      .from('sit_cycles')
      .select(CYCLE_COLUMNS)
      .eq('space_id', spaceId)
      .not('started_at', 'is', null)
      .not('ended_at', 'is', null)
      .order('ended_at', { ascending: false })
      .limit(120);
    if (error) throw error;
    return { data: (data as CycleRow[]).map(cycleOf), error: null };
  } catch (e) {
    return fail(e);
  }
}

export type SitMonth = { items: SitItem[]; promises: SitPromise[] };

/** One past month: what this phone may see of it. */
export async function loadSitMonth(spaceId: string, cycleId: string): Promise<Result<SitMonth>> {
  try {
    const userId = await currentUserId();
    const items = await loadItems(spaceId, userId, cycleId);
    const { data, error } = await supabase
      .from('sit_promises')
      .select(PROMISE_COLUMNS)
      .eq('cycle_id', cycleId)
      .order('created_at');
    if (error) throw error;
    const promises = await Promise.all(
      (data as PromiseRow[]).map((row) => promiseOf(spaceId, row)),
    );
    return { data: { items, promises }, error: null };
  } catch (e) {
    return fail(e);
  }
}

type Writer = Extract<Awaited<ReturnType<typeof roomWriter>>, { mode: 'sealed' }>;
type Answer = { data: unknown; error: { message: string } | null };

/**
 * Seals with the current Room key and sends; once more if the key moved on meanwhile. Nothing of
 * the sit-down is ever written readable.
 */
async function sealed<T>(
  spaceId: string,
  table: 'sit_settings' | 'sit_items' | 'sit_promises',
  send: (writer: Writer) => PromiseLike<Answer>,
): Promise<Result<T>> {
  const attempt = async () => {
    const writer = await roomWriter(spaceId, table);
    if (writer.mode === 'plain') throw new Error('not_switched');
    if (writer.mode === 'locked') return null;
    return send(writer);
  };
  try {
    let answer = await attempt();
    if (answer?.error?.message.includes('stale_epoch')) {
      forgetRoomState(spaceId);
      answer = await attempt();
    }
    if (!answer) return { data: null, error: t('keys.roomLocked') };
    return answer.error ? fail(answer.error) : { data: answer.data as T, error: null };
  } catch (e) {
    return fail(e);
  }
}

async function call(
  send: () => PromiseLike<{ error: { message: string } | null }>,
): Promise<Result<true>> {
  try {
    const { error } = await send();
    return error ? fail(error) : { data: true, error: null };
  } catch (e) {
    return fail(e);
  }
}

export function saveSitSettings(spaceId: string, settings: { dayOfMonth: number; title: string }) {
  return sealed<unknown>(spaceId, 'sit_settings', (writer) =>
    supabase.rpc('save_sit_settings', {
      p_space: spaceId,
      p_day_of_month: settings.dayOfMonth,
      p_sealed: writer.seal(spaceId, { title: settings.title.trim() }),
      p_epoch: writer.epoch,
      p_due: nextSitDay(settings.dayOfMonth, toLocalDateString()),
    }),
  );
}

export type NewItem = {
  slot: Slot;
  day: string;
  shared: boolean;
  value: Omit<ItemValue, 'file'>;
  photo?: { uri: string; width: number; height: number };
  voice?: { uri: string; ms: number; wave?: number[] };
};

/** The ids one attempt uses, the same on a retry, so a lost answer cannot add it twice. */
export type Attempt = { id: string; fileId: string };

export const newAttempt = (): Attempt => ({ id: newClientId(), fileId: newClientId() });

const sitFilePath = (spaceId: string, fileId: string) => `${spaceId}/${fileId}.bin`;
export const localSitFile = (spaceId: string, fileId: string, kind: MediaKind) =>
  `${spaceId}-sit-${fileId}.${kind === 'photo' ? 'jpg' : 'm4a'}`;

/** Seals and uploads the photo or recording, and keeps the plain copy on this phone. */
async function uploadFile(spaceId: string, fileId: string, item: NewItem) {
  const picked = item.photo ? await shrinkPhoto(item.photo) : null;
  const uri = picked?.uri ?? (item.voice as NonNullable<NewItem['voice']>).uri;
  const plain = await (await fetch(uri)).arrayBuffer();
  const sealedFile = sealBytes({ spaceId, fileId, variant: 'main' }, plain);
  const error = await uploadMedia(
    sitFilePath(spaceId, fileId),
    sealedFile.bytes,
    'application/octet-stream',
    () => {},
    BUCKET,
  );
  if (error) return { error };
  const kind: MediaKind = picked ? 'photo' : 'voice';
  const file: SealedFile = {
    id: fileId,
    key: sealedFile.key,
    sha256: sealedFile.sha256,
    bytes: sealedFile.size,
    ...(picked ? { w: picked.width, h: picked.height } : null),
    ...(item.voice ? { ms: item.voice.ms, wave: item.voice.wave } : null),
  };
  const scope = { userId: await currentUserId(), spaceId };
  await roomStore.saveFile(scope, localSitFile(spaceId, fileId, kind), uri, roomStore.epoch());
  return { error: null, file, kind };
}

export async function addSitItem(
  spaceId: string,
  item: NewItem,
  attempt: Attempt,
): Promise<Result<true>> {
  let file: SealedFile | undefined;
  let kind: MediaKind | undefined;
  try {
    if (item.photo || item.voice) {
      // Asked before the upload: a Room that cannot take the item takes no file either.
      const first = await roomWriter(spaceId, 'sit_items');
      if (first.mode === 'plain') return fail({ message: 'not_switched' });
      if (first.mode === 'locked') return { data: null, error: t('keys.roomLocked') };
      const upload = await uploadFile(spaceId, attempt.fileId, item);
      if (upload.error !== null) return { data: null, error: upload.error };
      file = upload.file;
      kind = upload.kind;
    }
  } catch (e) {
    return fail(e);
  }
  const value: ItemValue = { ...item.value, ...(file ? { file } : null) };
  const result = await sealed<unknown>(spaceId, 'sit_items', (writer) =>
    supabase.rpc('add_sit_item', {
      p_space: spaceId,
      p_id: attempt.id,
      p_slot: item.slot,
      p_day: item.day,
      p_shared: item.shared,
      p_sealed: writer.seal(attempt.id, value),
      p_epoch: writer.epoch,
      p_media_id: file?.id ?? null,
      p_media_kind: kind ?? null,
    }),
  );
  return result.error === null ? { data: true, error: null } : result;
}

/** New words or sharing for an item the other has not seen. Its file stays as it was. */
export function editSitItem(spaceId: string, id: string, shared: boolean, value: ItemValue) {
  return sealed<unknown>(spaceId, 'sit_items', (writer) =>
    supabase.rpc('edit_sit_item', {
      p_id: id,
      p_shared: shared,
      p_sealed: writer.seal(id, value),
      p_epoch: writer.epoch,
    }),
  );
}

export const deleteSitItem = (id: string) =>
  call(() => supabase.rpc('delete_sit_item', { p_id: id }));
export const moveSitDay = (cycleId: string, day: string) =>
  call(() => supabase.rpc('move_sit_day', { p_cycle: cycleId, p_day: day }));
export const startSit = (cycleId: string) =>
  call(() => supabase.rpc('start_sit', { p_cycle: cycleId }));
export const showSitCard = (cycleId: string, itemId: string) =>
  call(() => supabase.rpc('show_sit_card', { p_cycle: cycleId, p_item: itemId }));
export const passSitTurn = (cycleId: string, done: boolean) =>
  call(() => supabase.rpc('pass_sit_turn', { p_cycle: cycleId, p_done: done }));
export const setPromiseDone = (id: string, done: boolean) =>
  call(() => supabase.rpc('set_sit_promise_done', { p_id: id, p_done: done }));

export const settleSitCard = (cycleId: string, itemId: string, outcome: 'talked' | 'later') =>
  call(() =>
    supabase.rpc('settle_sit_card', { p_cycle: cycleId, p_item: itemId, p_outcome: outcome }),
  );

/** The card becomes a promise of one of them, or of both (`ownerId` null). */
export function promiseSitCard(
  spaceId: string,
  cycleId: string,
  itemId: string,
  promise: { id: string; ownerId: string | null; text: string },
) {
  return sealed<unknown>(spaceId, 'sit_promises', (writer) =>
    supabase.rpc('settle_sit_card', {
      p_cycle: cycleId,
      p_item: itemId,
      p_outcome: 'promise',
      p_promise_id: promise.id,
      p_owner: promise.ownerId,
      p_sealed: writer.seal(promise.id, { text: promise.text.trim() }),
      p_epoch: writer.epoch,
    }),
  );
}

export function endSit(cycle: SitCycle, dayOfMonth: number, nextId: string) {
  return call(() =>
    supabase.rpc('end_sit', {
      p_cycle: cycle.id,
      p_next_id: nextId,
      p_next_due: followingSitDay(dayOfMonth, cycle.dueDay, toLocalDateString()),
    }),
  );
}

/** The opened photo or recording: the phone's copy, else downloaded and opened now. */
export async function sitFileUri(
  spaceId: string,
  file: SealedFile,
  kind: MediaKind,
): Promise<string | null> {
  try {
    const scope = { userId: await currentUserId(), spaceId };
    const name = localSitFile(spaceId, file.id, kind);
    const here = await roomStore.fileUri(scope, name);
    if (here) return here;
    const link = await mediaLink(sitFilePath(spaceId, file.id), BUCKET);
    if (link.error !== null) return null;
    return await keepSealedFile(scope, name, link.data, file);
  } catch {
    return null;
  }
}
