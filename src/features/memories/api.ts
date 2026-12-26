/**
 * The Memory Tree's server side (docs/MEMORIES.md). Words and photos are sealed with the Room key
 * before they leave the phone, and what has been opened is kept in the phone's copy.
 */
import type { SealedFile } from '@/features/crypto/envelope';
import { newClientId } from '@/features/room/logic';
import { roomStore } from '@/features/room/local';
import type { Scope } from '@/features/room/local/types';
import { mediaLink, uploadMedia } from '@/features/room/media/api';
import { shrinkPhoto } from '@/features/room/media/pick-photo';
import { keepSealedFile, sealBytes } from '@/features/room/sealed/files';
import { forgetRoomState, openRoomRow, roomWriter } from '@/features/room/sealed/room-seal';
import { currentUserId } from '@/features/room/sealed/sealing';
import { t } from '@/i18n';
import { supabase } from '@/lib/supabase';

import {
  localPhoto,
  MEMORY_BUCKET,
  memoryKey,
  opensAt,
  serverPhoto,
  sortMemories,
  validInput,
  type KeptMemory,
  type MemoryValue,
} from './logic';
import type { Memory, MemoryKind, NewMemory } from './types';

export type Result<T> = { data: T; error: null } | { data: null; error: string };

export type Loaded = {
  memories: Memory[];
  /** Set when the server could not be asked: the list is then the phone's copy. */
  error: string | null;
};

function errorText(e: unknown): string {
  const message = (e as { message?: string } | null)?.message ?? '';
  if (message.includes('not_switched')) return t('memories.errNotReady');
  if (message.includes('no_partner')) return t('memories.errNoPartner');
  if (message.includes('storage_full')) return t('memories.errFull');
  if (message.includes('too_many') || message.includes('rate_limited')) {
    return t('memories.errTooMany');
  }
  if (message.includes('too_large')) return t('memories.errPhoto');
  return t('memories.errGeneric');
}

const fail = (error: string): { data: null; error: string } => ({ data: null, error });

const COLUMNS =
  'id, space_id, author_id, kind, day, opens_at, photo_id, created_at, memory_bodies(sealed, epoch)';

type Body = { sealed: string; epoch: number };

type Row = {
  id: string;
  space_id: string;
  author_id: string;
  kind: string;
  day: string;
  opens_at: string | null;
  photo_id: string | null;
  created_at: string;
  /** Null when the server withholds it: a letter before its day. */
  memory_bodies: Body | Body[] | null;
};

const bodyOf = ({ memory_bodies: body }: Row) => (Array.isArray(body) ? body[0] : body) ?? null;

const openBody = (row: Row, body: Body) =>
  openRoomRow<MemoryValue>(row.space_id, 'memory_bodies', row.id, body);

/** The opened photo: the phone's copy, else downloaded and opened now. Null when it cannot be. */
async function photoUri(scope: Scope, name: string, file: SealedFile): Promise<string | null> {
  try {
    const here = await roomStore.fileUri(scope, name);
    if (here) return here;
    const link = await mediaLink(serverPhoto(scope.spaceId, file.id), MEMORY_BUCKET);
    if (link.error !== null) return null;
    return await keepSealedFile(scope, name, link.data, file);
  } catch {
    return null;
  }
}

async function fromKept(scope: Scope, { photo, ...memory }: KeptMemory): Promise<Memory> {
  // A copy kept by version 6 has no time.
  const time = memory.time ?? null;
  return { ...memory, time, photoUri: photo ? await roomStore.fileUri(scope, photo) : null };
}

/** Null for a memory this phone cannot open yet and holds no copy of: left out, not shown blank. */
async function opened(
  scope: Scope,
  row: Row,
  kept: KeptMemory | undefined,
  epoch: number,
): Promise<Memory | null> {
  const mine = row.author_id === scope.userId;
  const body = bodyOf(row);
  const value = body ? await openBody(row, body) : null;
  const locked = !body && !mine && row.kind === 'letter';
  if (!value && !locked) return kept ? fromKept(scope, kept) : null;

  const photo = value?.photo ? localPhoto(scope.spaceId, value.photo.id) : null;
  const uri = photo && value?.photo ? await photoUri(scope, photo, value.photo) : null;
  const record: KeptMemory = {
    id: row.id,
    kind: row.kind as MemoryKind,
    day: row.day,
    time: value?.time ?? null,
    title: value?.title ?? null,
    note: value?.note ?? null,
    authorId: row.author_id,
    mine,
    locked,
    createdAt: row.created_at,
    photo,
  };
  await roomStore.setValue(scope, memoryKey(row.id), record, epoch);
  if (kept?.photo && kept.photo !== photo) await roomStore.removeFile(scope, kept.photo);
  const { photo: _, ...memory } = record;
  return { ...memory, photoUri: uri };
}

/** Every memory of the Room, newest day first. */
export async function loadMemories(spaceId: string): Promise<Loaded> {
  let scope: Scope | null = null;
  let kept = new Map<string, KeptMemory>();
  try {
    scope = { userId: await currentUserId(), spaceId };
    const epoch = roomStore.epoch();
    const records = await roomStore.values<KeptMemory>(scope, memoryKey(''));
    kept = new Map(records.map(({ value }) => [value.id, value]));

    const { data, error } = await supabase
      .from('memories')
      .select(COLUMNS)
      .eq('space_id', spaceId)
      .order('day', { ascending: false })
      .limit(1000);
    if (error) throw new Error(error.message);
    const rows = data as unknown as Row[];

    const memories: Memory[] = [];
    // One at a time: a first load has every photo to fetch.
    for (const row of rows) {
      const memory = await opened(scope, row, kept.get(row.id), epoch);
      if (memory) memories.push(memory);
    }

    // What its maker deleted leaves the phone too.
    const there = new Set(rows.map((row) => row.id));
    for (const record of kept.values()) {
      if (there.has(record.id) || rows.length === 1000) continue;
      await roomStore.removeValue(scope, memoryKey(record.id));
      if (record.photo) await roomStore.removeFile(scope, record.photo);
    }
    return { memories: sortMemories(memories), error: null };
  } catch {
    const memories: Memory[] = [];
    if (scope) {
      for (const record of kept.values()) memories.push(await fromKept(scope, record));
    }
    return { memories: sortMemories(memories), error: t('memories.errLoad') };
  }
}

/** The ids one attempt uses, the same on a retry, so a lost answer cannot add it twice. */
export type Attempt = { id: string; photoId: string };

export const newAttempt = (): Attempt => ({ id: newClientId(), photoId: newClientId() });

/** Shrinks, seals and uploads a picked photo. Returns what opens it, and where the plain one is. */
async function uploadPhoto(
  spaceId: string,
  photoId: string,
  picked: NonNullable<NewMemory['photo']>,
) {
  const small = await shrinkPhoto(picked);
  const plain = await (await fetch(small.uri)).arrayBuffer();
  const sealed = sealBytes({ spaceId, fileId: photoId, variant: 'main' }, plain);
  const error = await uploadMedia(
    serverPhoto(spaceId, photoId),
    sealed.bytes,
    'application/octet-stream',
    () => {},
    MEMORY_BUCKET,
  );
  if (error) return { error };
  const file: SealedFile = {
    id: photoId,
    key: sealed.key,
    sha256: sealed.sha256,
    bytes: sealed.size,
    w: small.width,
    h: small.height,
  };
  return { error: null, file, uri: small.uri };
}

/** The photo a memory has now, for an update that keeps it. */
async function currentPhoto(id: string): Promise<SealedFile | null> {
  const { data, error } = await supabase
    .from('memories')
    .select(COLUMNS)
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  const row = data as unknown as Row | null;
  const body = row ? bodyOf(row) : null;
  const value = row && body ? await openBody(row, body) : null;
  // Writing over what cannot be opened would lose its photo.
  if (!value) throw new Error('not_found');
  return value.photo;
}

/** Adds a memory, or with `update` replaces the one with `attempt.id`. */
export async function saveMemory(
  spaceId: string,
  input: NewMemory,
  attempt: Attempt,
  update = false,
): Promise<Result<true>> {
  if (!validInput(input)) return fail(t('memories.errInput'));
  try {
    const scope = { userId: await currentUserId(), spaceId };
    const epoch = roomStore.epoch();
    // Asked before the upload: a Room that cannot take the memory takes no file either.
    const first = await roomWriter(spaceId, 'memory_bodies');
    if (first.mode === 'plain') return fail(t('memories.errNotReady'));
    if (first.mode === 'locked') return fail(t('keys.roomLocked'));

    const before = update ? await currentPhoto(attempt.id) : null;
    const shown = before ? await roomStore.fileUri(scope, localPhoto(spaceId, before.id)) : null;
    // The screen may hand back the photo it was given: that is keeping it.
    const picked = input.photo && input.photo.uri !== shown ? input.photo : null;
    let photo = input.removePhoto ? null : before;
    if (picked) {
      const upload = await uploadPhoto(spaceId, attempt.photoId, picked);
      if (upload.error !== null) return fail(upload.error);
      photo = upload.file;
      await roomStore.saveFile(scope, localPhoto(spaceId, attempt.photoId), upload.uri, epoch);
    }

    const value: MemoryValue = {
      title: input.title.trim(),
      note: input.note?.trim() || null,
      photo,
      ...(input.time && input.kind !== 'letter' ? { time: input.time } : null),
    };
    const send = async () => {
      const writer = await roomWriter(spaceId, 'memory_bodies');
      if (writer.mode !== 'sealed') throw new Error('not_ready');
      const args = {
        p_id: attempt.id,
        p_kind: input.kind,
        p_day: input.day,
        p_sealed: writer.seal(attempt.id, value),
        p_epoch: writer.epoch,
        p_opens_at: opensAt(input),
        p_photo_id: photo?.id,
      };
      return update
        ? supabase.rpc('update_memory', args)
        : supabase.rpc('add_memory', { ...args, p_space: spaceId });
    };
    let { error } = await send();
    if (error?.message.includes('stale_epoch')) {
      forgetRoomState(spaceId);
      ({ error } = await send());
    }
    return error ? fail(errorText(error)) : { data: true, error: null };
  } catch (e) {
    return fail(errorText(e));
  }
}

export async function deleteMemory(spaceId: string, id: string): Promise<Result<true>> {
  try {
    const scope = { userId: await currentUserId(), spaceId };
    const { error } = await supabase.rpc('delete_memory', { p_id: id });
    if (error) return fail(errorText(error));
    const kept = await roomStore.getValue<KeptMemory>(scope, memoryKey(id));
    await roomStore.removeValue(scope, memoryKey(id));
    if (kept?.photo) await roomStore.removeFile(scope, kept.photo);
    return { data: true, error: null };
  } catch (e) {
    return fail(errorText(e));
  }
}
