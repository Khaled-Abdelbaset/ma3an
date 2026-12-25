/** PB2: photos, voice notes and our own sounds, kept on the phone. */
import { loadMedia, mediaLink, type RoomMedia } from '../media/api';
import { MEDIA_BUCKET, photoPath, voicePath } from '../media/logic';
import { loadRoomSound, soundLink, type RoomSound } from '../sounds/api';
import { ownSoundId } from '../sounds/logic';
import { fileMeta, keepSealedFile } from '../sealed/files';
import { openStickers, stickerLink } from '../stickers/photo-api';
import { supabase } from '@/lib/supabase';
import { photoStickerId, STICKER_BUCKET, stickerPath } from '../stickers/photo';
import type { Message } from '../types';
import { roomStore, type Scope } from './index';
import { mediaKey, photoFile, soundFile, soundKey, stickerFile, voiceFile } from './row';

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
 * A sound of our own: kept ones first (they never change). One the server no longer has still
 * plays from here: missing there is not "deleted" (PB9). Its maker's phone removes its copy when
 * they delete it (`use-room-sounds.ts`).
 */
export async function soundRecord(scope: Scope, id: string) {
  const kept = await roomStore.getValue<RoomSound>(scope, soundKey(id));
  if (kept) return { data: kept, error: null };
  const epoch = roomStore.epoch();
  const result = await loadRoomSound(id);
  if (result.data) await roomStore.setValue(scope, soundKey(id), result.data, epoch);
  return result;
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

/**
 * The picture of a photo sticker of ours. An encrypted one is never kept without its key: the
 * bytes would look like the picture and be reported as saved.
 */
export async function keepSticker(scope: Scope, id: string, epoch: number): Promise<boolean> {
  const { spaceId } = scope;
  if (await roomStore.fileUri(scope, stickerFile(spaceId, id))) return true;
  if (!(await fileMeta(scope, id))) {
    const { data, error } = await supabase
      .from('space_stickers')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error || !data) return false;
    if (data.sealed) {
      await openStickers([data]);
      if (!(await fileMeta(scope, id))) return false;
    }
  }
  const link = () => stickerLink(STICKER_BUCKET, stickerPath(spaceId, id));
  return ensureFile(scope, stickerFile(spaceId, id), link, epoch, { id, variant: 'main' });
}

/** The file of a sound of ours. */
export async function keepSound(scope: Scope, sound: RoomSound, epoch: number): Promise<boolean> {
  if (sound.unreadable) return false;
  const name = soundFile(scope.spaceId, sound.id, sound.format);
  return ensureFile(scope, name, () => soundLink(sound), epoch, { id: sound.id, variant: 'main' });
}

/**
 * Whether everything this message shows is on the phone now. Only then may the server be told it
 * is saved: it removes what it is told about.
 */
export async function hasFiles(scope: Scope, message: Message): Promise<boolean> {
  const { kind, item_id: id } = message;
  const { spaceId } = scope;
  if (!id) return kind === 'text';
  const names: string[] = [];
  if (kind === 'photo') names.push(photoFile(spaceId, id, true), photoFile(spaceId, id));
  if (kind === 'voice') names.push(voiceFile(spaceId, id));
  const sound = kind === 'sound' ? ownSoundId(id) : null;
  if (sound) {
    const record = await roomStore.getValue<RoomSound>(scope, soundKey(sound));
    if (!record) return false;
    names.push(soundFile(spaceId, sound, record.format));
  }
  const sticker = kind === 'sticker' ? photoStickerId(id) : null;
  if (sticker) names.push(stickerFile(spaceId, sticker));
  for (const name of names) {
    if (!(await roomStore.fileUri(scope, name))) return false;
  }
  return true;
}

/** Fetches what one message needs to be seen or heard without a network. */
async function keep(scope: Scope, message: Message, epoch: number): Promise<boolean> {
  const { kind, item_id: id, deleted_at: deleted } = message;
  const { spaceId } = scope;
  // What cannot be opened is not downloaded: its files are encrypted for a key not held.
  if (!id || deleted || message.unreadable) return true;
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
  const sticker = kind === 'sticker' ? photoStickerId(id) : null;
  if (sticker) return keepSticker(scope, sticker, epoch);
  const sound = kind === 'sound' ? ownSoundId(id) : null;
  if (!sound) return true;
  const record = await soundRecord(scope, sound);
  if (record.error !== null) return false;
  if (!record.data) return true;
  // One that cannot be opened is passed over, not a reason to stop.
  return record.data.unreadable ? true : keepSound(scope, record.data, epoch);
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
