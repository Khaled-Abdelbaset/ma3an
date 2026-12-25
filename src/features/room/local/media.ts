/** PB2: photos, voice notes and our own sounds, kept on the phone. */
import { loadMedia, mediaLink, type RoomMedia } from '../media/api';
import { MEDIA_BUCKET, photoPath, voicePath } from '../media/logic';
import { loadRoomSound, soundLink, type RoomSound } from '../sounds/api';
import { ownSoundId } from '../sounds/logic';
import { fileMeta, keepSealedFile } from '../sealed/files';
import type { Message } from '../types';
import { roomStore, type Scope } from './index';
import { mediaKey, photoFile, soundFile, soundKey, voiceFile } from './row';

/** The details of a photo or voice note: kept ones first (they never change). */
export async function mediaRecord(scope: Scope, id: string) {
  const result = await storedRecord(scope, id);
  const file = result.data ? await fileMeta(scope, id) : null;
  if (!result.data || !file) return result;
  // An encrypted file's shape and length are not on the server: they came with the message.
  return {
    data: {
      ...result.data,
      duration_ms: file.ms ?? result.data.duration_ms,
      width: file.w ?? result.data.width,
      height: file.h ?? result.data.height,
      waveform: file.wave ?? result.data.waveform,
    },
    error: null,
  };
}

async function storedRecord(scope: Scope, id: string) {
  const kept = await roomStore.getValue<RoomMedia>(scope, mediaKey(id));
  if (kept) return { data: kept, error: null };
  const epoch = roomStore.epoch();
  const result = await loadMedia(id);
  if (result.data) await roomStore.setValue(scope, mediaKey(id), result.data, epoch);
  return result;
}

/**
 * A sound of our own: asked from the server first, so one its maker deleted goes from here too;
 * the kept record answers when the server cannot.
 */
export async function soundRecord(scope: Scope, id: string) {
  const epoch = roomStore.epoch();
  const result = await loadRoomSound(id);
  if (result.error === null) {
    if (result.data) await roomStore.setValue(scope, soundKey(id), result.data, epoch);
    else {
      const kept = await roomStore.getValue<RoomSound>(scope, soundKey(id));
      if (kept) await roomStore.removeFile(scope, soundFile(scope.spaceId, id, kept.format));
      await roomStore.removeValue(scope, soundKey(id));
    }
    return result;
  }
  const kept = await roomStore.getValue<RoomSound>(scope, soundKey(id));
  return kept ? { data: kept, error: null } : result;
}

/** Downloads a file unless it is here. False when the server could not be asked. */
async function ensureFile(
  scope: Scope,
  name: string,
  link: () => Promise<{ data: string | null; error: string | null }>,
  epoch: number,
  /** Set when the file may be encrypted. */
  sealed?: { id: string; variant: 'main' | 'thumb' },
): Promise<boolean> {
  if (await roomStore.fileUri(scope, name)) return true;
  const url = await link();
  if (!url.data) return false;
  const file = sealed ? await fileMeta(scope, sealed.id) : null;
  if (!file) await roomStore.saveFile(scope, name, url.data, epoch);
  else await keepSealedFile(scope, name, url.data, file, sealed!.variant);
  return true;
}

/** Fetches what one message needs to be seen or heard without a network. */
async function keep(scope: Scope, message: Message, epoch: number): Promise<boolean> {
  const { kind, item_id: id, deleted_at: deleted } = message;
  const { spaceId } = scope;
  if (!id || deleted) return true;
  if (kind === 'photo' || kind === 'voice') {
    const record = await mediaRecord(scope, id);
    if (record.error !== null) return false;
    if (!record.data) return true; // Cleared from the server.
    const files: [string, string, 'main' | 'thumb'][] =
      kind === 'photo'
        ? [
            [photoFile(spaceId, id, true), photoPath(spaceId, id, true), 'thumb'],
            [photoFile(spaceId, id), photoPath(spaceId, id), 'main'],
          ]
        : [[voiceFile(spaceId, id), voicePath(spaceId, id), 'main']];
    for (const [name, path, variant] of files) {
      const link = () => mediaLink(path, MEDIA_BUCKET);
      if (!(await ensureFile(scope, name, link, epoch, { id, variant }))) return false;
    }
    return true;
  }
  const sound = kind === 'sound' ? ownSoundId(id) : null;
  if (!sound) return true;
  const record = await soundRecord(scope, sound);
  if (record.error !== null) return false;
  if (!record.data) return true;
  const kept = record.data;
  return ensureFile(scope, soundFile(spaceId, kept.id, kept.format), () => soundLink(kept), epoch, {
    id: kept.id,
    variant: 'main',
  });
}

let queue: Promise<unknown> = Promise.resolve();

/**
 * Keeps the files of these messages, one at a time, newest first. Stops at the first failure:
 * offline, the rest would fail too, and the next sync tries again.
 */
export function keepFiles(scope: Scope, messages: Message[]): Promise<void> {
  const epoch = roomStore.epoch();
  const next = queue.then(async () => {
    if (!(await roomStore.isAvailable())) return;
    for (const message of messages) {
      if (epoch !== roomStore.epoch() || !(await keep(scope, message, epoch))) return;
    }
  });
  const safe = next.catch(() => undefined);
  queue = safe;
  return safe;
}
