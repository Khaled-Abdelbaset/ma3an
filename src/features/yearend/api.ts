/**
 * The year-end's server side (docs/YEAR_END.md). Everything said is sealed with the Room key
 * before it leaves the phone. What the partner may not see yet is simply not sent to this phone:
 * row level security and the server's clock decide, not this file.
 */
import type { SealedFile } from '@/features/crypto/envelope';
import { newClientId } from '@/features/room/logic';
import { roomStore } from '@/features/room/local';
import { mediaLink, uploadMedia } from '@/features/room/media/api';
import { keepSealedFile, sealBytes } from '@/features/room/sealed/files';
import { forgetRoomState, openRoomRow, roomWriter } from '@/features/room/sealed/room-seal';
import { currentUserId } from '@/features/room/sealed/sealing';
import { t } from '@/i18n';
import { supabase } from '@/lib/supabase';

import type { ItemValue, NewYearItem, YearEnd, YearItem, YearKind, YearWindow } from './types';

const BUCKET = 'room-yearend';

export type Result<T> = { data: T; error: null } | { data: null; error: string };

const ERRORS = {
  not_switched: 'year.errNotReady',
  no_partner: 'year.errNoPartner',
  closed: 'year.errClosed',
  not_open: 'year.errNotOpen',
  answered: 'year.errAnswered',
  taken: 'year.errTaken',
  has_top: 'year.errHasTop',
  too_large: 'year.errBig',
  storage_full: 'year.errFull',
  rate_limited: 'year.errTooMany',
} as const;

export function errorText(e: unknown): string {
  const message = (e as { message?: string } | null)?.message ?? '';
  const known = Object.entries(ERRORS).find(([code]) => message.includes(code));
  return t(known ? known[1] : 'year.errGeneric');
}

const fail = (e: unknown): { data: null; error: string } => ({ data: null, error: errorText(e) });

/** A server without the year-end yet. */
const missing = (error: { code?: string }) =>
  ['PGRST202', 'PGRST205', '42P01'].includes(error.code ?? '');

type WindowRow = {
  year: number;
  time_zone: string;
  opens_at: string;
  reveal_at: string;
  midnight_at: string;
  capsules?: string[];
};

const windowOf = (row: WindowRow): YearWindow => ({
  year: row.year,
  timeZone: row.time_zone,
  opensAt: row.opens_at,
  revealAt: row.reveal_at,
  midnightAt: row.midnight_at,
  capsuleAuthors: row.capsules ?? [],
});

/** The phone's zone, used only if this phone is the first to open a year. */
export function phoneTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo';
  } catch {
    return 'Africa/Cairo';
  }
}

/** The Room's years and the server's time; opens this year's when its two weeks have come. */
export async function loadYearEnd(spaceId: string): Promise<Result<YearEnd>> {
  try {
    const userId = await currentUserId();
    const open = (zone: string) =>
      supabase.rpc('open_yearend', { p_space: spaceId, p_time_zone: zone });
    let answer = await open(phoneTimeZone());
    // A zone name the server does not know.
    if (answer.error?.message.includes('invalid_input')) answer = await open('Africa/Cairo');
    if (answer.error) {
      if (missing(answer.error))
        return { data: { userId, clockOffset: 0, years: [] }, error: null };
      throw answer.error;
    }
    const { now, years } = answer.data as unknown as { now: string; years: WindowRow[] };
    return {
      data: { userId, clockOffset: Date.parse(now) - Date.now(), years: years.map(windowOf) },
      error: null,
    };
  } catch (e) {
    return fail(e);
  }
}

/** For the phone's reminders: the newest year of every Room I am in, and what I have added. */
export async function loadYearReminderSources(): Promise<
  Result<{ spaceId: string; window: YearWindow; items: YearItem[] }[]>
> {
  try {
    const { data, error } = await supabase
      .from('yearend_years')
      .select('space_id, year, time_zone, opens_at, reveal_at, midnight_at')
      .order('year', { ascending: false });
    // A server without the year-end yet must not silence the other reminders.
    if (error && missing(error)) return { data: [], error: null };
    if (error) throw error;
    const userId = await currentUserId();
    const sources = [];
    const seen = new Set<string>();
    for (const row of data) {
      if (seen.has(row.space_id)) continue;
      seen.add(row.space_id);
      const mine = await supabase
        .from('yearend_items')
        .select('id, kind, slot')
        .eq('space_id', row.space_id)
        .eq('year', row.year)
        .eq('author_id', userId);
      if (mine.error) throw mine.error;
      // Only which kinds are there: reminders open nothing.
      const items = mine.data.map((item): YearItem => ({
        id: item.id,
        year: row.year,
        authorId: userId,
        mine: true,
        kind: item.kind as YearKind,
        slot: item.slot,
        crown: null,
        refId: null,
        value: null,
        createdAt: '',
      }));
      sources.push({ spaceId: row.space_id, window: windowOf(row), items });
    }
    return { data: sources, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** Everything of one year that this phone may see now. */
export async function loadYearItems(spaceId: string, year: number): Promise<Result<YearItem[]>> {
  try {
    const userId = await currentUserId();
    const { data, error } = await supabase
      .from('yearend_items')
      .select('id, year, author_id, kind, slot, crown, ref_id, sealed, epoch, created_at')
      .eq('space_id', spaceId)
      // Last year's time capsule opens with this year's report.
      .or(`year.eq.${year},and(year.eq.${year - 1},kind.eq.capsule)`)
      .order('slot')
      .order('created_at')
      .limit(100);
    if (error) throw error;
    const items = await Promise.all(
      data.map(async (row): Promise<YearItem> => ({
        id: row.id,
        year: row.year,
        authorId: row.author_id,
        mine: row.author_id === userId,
        kind: row.kind as YearKind,
        slot: row.slot,
        crown: row.crown,
        refId: row.ref_id,
        value: await openRoomRow<ItemValue>(spaceId, 'yearend_items', row.id, row),
        createdAt: row.created_at,
      })),
    );
    return { data: items, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** The ids one attempt uses, the same on a retry, so a lost answer cannot add it twice. */
export type Attempt = { id: string; fileId: string };
export const newAttempt = (): Attempt => ({ id: newClientId(), fileId: newClientId() });

const filePath = (spaceId: string, fileId: string) => `${spaceId}/${fileId}.bin`;
const localName = (spaceId: string, fileId: string, ext: string) =>
  `${spaceId}-year-${fileId}.${ext}`;

/** Seals and uploads the file, and keeps the plain copy on this phone. */
async function uploadFile(spaceId: string, fileId: string, item: NewYearItem) {
  const picked = item.picked as NonNullable<NewYearItem['picked']>;
  const plain = await (await fetch(picked.uri)).arrayBuffer();
  const sealedFile = sealBytes({ spaceId, fileId, variant: 'main' }, plain);
  const error = await uploadMedia(
    filePath(spaceId, fileId),
    sealedFile.bytes,
    'application/octet-stream',
    () => {},
    BUCKET,
    // A video of 8 MB takes minutes on a slow line.
    300_000,
  );
  if (error) return { error };
  const file: SealedFile = {
    id: fileId,
    key: sealedFile.key,
    sha256: sealedFile.sha256,
    bytes: sealedFile.size,
    ...(picked.width ? { w: picked.width, h: picked.height } : null),
    ...(picked.ms ? { ms: picked.ms } : null),
  };
  const scope = { userId: await currentUserId(), spaceId };
  await roomStore.saveFile(
    scope,
    localName(spaceId, fileId, picked.ext),
    picked.uri,
    roomStore.epoch(),
  );
  return { error: null, file };
}

/**
 * Adds one item, or replaces `current`. Nothing of the year-end is ever written readable: a Room
 * that cannot seal takes nothing, and no file either.
 */
export async function saveYearItem(
  spaceId: string,
  item: NewYearItem,
  attempt: Attempt,
  current?: YearItem,
): Promise<Result<true>> {
  try {
    const id = current?.id ?? attempt.id;
    let value: ItemValue = {
      text: item.text?.trim() || undefined,
      name: item.picked?.name,
      ms: item.picked?.ms,
    };
    if (item.picked) {
      const writer = await roomWriter(spaceId, 'yearend_items');
      if (writer.mode === 'plain') return fail({ message: 'not_switched' });
      if (writer.mode === 'locked') return { data: null, error: t('keys.roomLocked') };
      // A replacement is a new file: a file on the server never changes.
      const fileId = current ? newClientId() : attempt.fileId;
      const upload = await uploadFile(spaceId, fileId, item);
      if (upload.error !== null) return { data: null, error: upload.error };
      value = { ...value, file: upload.file, ext: item.picked.ext };
    } else if (current?.value?.file) {
      const { file, ext, name, ms } = current.value;
      value = { ...value, file, ext, name, ms };
    }
    const send = async () => {
      const writer = await roomWriter(spaceId, 'yearend_items');
      if (writer.mode === 'plain') throw new Error('not_switched');
      if (writer.mode === 'locked') return null;
      return supabase.rpc('save_yearend_item', {
        p_space: spaceId,
        p_year: item.year,
        p_id: id,
        p_kind: item.kind,
        p_slot: item.slot,
        p_sealed: writer.seal(id, value),
        p_epoch: writer.epoch,
        p_ref: item.refId ?? undefined,
        p_file_id: value.file?.id,
      });
    };
    let answer = await send();
    if (answer?.error?.message.includes('stale_epoch')) {
      forgetRoomState(spaceId);
      answer = await send();
    }
    if (!answer) return { data: null, error: t('keys.roomLocked') };
    return answer.error ? fail(answer.error) : { data: true, error: null };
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

export const deleteYearItem = (id: string) =>
  call(() => supabase.rpc('delete_yearend_item', { p_id: id }));

export const setCrown = (id: string, crown: number | null) =>
  call(() => supabase.rpc('set_yearend_crown', { p_id: id, p_crown: crown as unknown as number }));

/** The opened file of an item: the phone's copy, else downloaded and opened now. */
export async function yearFileUri(spaceId: string, value: ItemValue): Promise<string | null> {
  const { file, ext } = value;
  if (!file || !ext) return null;
  try {
    const scope = { userId: await currentUserId(), spaceId };
    const name = localName(spaceId, file.id, ext);
    const here = await roomStore.fileUri(scope, name);
    if (here) return here;
    const link = await mediaLink(filePath(spaceId, file.id), BUCKET);
    if (link.error !== null) return null;
    return await keepSealedFile(scope, name, link.data, file);
  } catch {
    return null;
  }
}
