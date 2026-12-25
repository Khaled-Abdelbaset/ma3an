/** PB2: the pure rules of what a message looks like in the phone's copy. */
import { isChatKind } from '../logic';
import { isMediaKind, photoPath, voicePath, MEDIA_BUCKET } from '../media/logic';
import { ownSoundId, soundPath, SOUNDS_BUCKET } from '../sounds/logic';
import type { Message } from '../types';

/**
 * The message as it may be kept, or null when it is not chat. Words are kept for a text message
 * only: whatever else a row may carry one day (a secret's words above all) never reaches the disk.
 */
export function storable(message: Message): Message | null {
  if (!isChatKind(message.kind) || message.kind === 'secret') return null;
  if (message.kind === 'text' && !message.deleted_at) return message;
  // A link's preview is kept exactly as long as the words that hold the link.
  const bare = message.link_preview ? { ...message, link_preview: null } : message;
  return message.deleted_at ? { ...bare, body: null, item_id: null } : { ...bare, body: null };
}

/**
 * Words as they are compared in a search: the same folding as `private.search_text` in the
 * database. Harakat and tatweel are dropped, the alef, hamza, ya and ta marbuta spellings count
 * as one letter, and Arabic digits as Latin ones. What is stored and shown never changes.
 */
export function foldSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱىةؤئ٠-٩]/g, (c) => FOLDED[c]);
}

const FOLDED: Record<string, string> = Object.fromEntries(
  [...'أإآٱىةؤئ٠١٢٣٤٥٦٧٨٩'].map((from, i) => [from, 'اااايهوي0123456789'[i]]),
);

/** The folded words of a message a search may find, or null. */
export function searchable(message: Message): string | null {
  const found = message.kind === 'text' && !message.deleted_at && message.body !== null;
  return found ? foldSearch(message.body as string) : null;
}

/** Whether the words (or the sticker) are there to be shown. */
export function hasContent(message: Message): boolean {
  if (message.unreadable) return false;
  if (message.kind === 'text') return message.body !== null;
  return message.kind !== 'sticker' || message.item_id !== null;
}

/**
 * The time in microseconds, to order and page by. The strings cannot be compared: the database
 * drops trailing zeros from the fraction, and `Date` keeps only milliseconds of it.
 */
export function sortKey(createdAt: string): number {
  const fraction = /\.(\d+)/.exec(createdAt)?.[1] ?? '';
  const rest = fraction.padEnd(6, '0').slice(3, 6);
  return Date.parse(createdAt) * 1000 + Number(rest);
}

export function mediaKey(mediaId: string): string {
  return `media:${mediaId}`;
}

/** The key of an encrypted file, by the file's id. */
export function fileKeyKey(fileId: string): string {
  return `filekey:${fileId}`;
}

export function soundKey(soundId: string): string {
  return `sound:${soundId}`;
}

export function photoFile(spaceId: string, id: string, thumb = false): string {
  return `${MEDIA_BUCKET}/${photoPath(spaceId, id, thumb)}`;
}

export function voiceFile(spaceId: string, id: string): string {
  return `${MEDIA_BUCKET}/${voicePath(spaceId, id)}`;
}

export function soundFile(spaceId: string, id: string, format: string): string {
  return `${SOUNDS_BUCKET}/${soundPath(spaceId, id, format)}`;
}

/**
 * What goes with a message and must go when it does: its files and its record. A sound of our own
 * belongs to the Room, not to one message, so it stays.
 */
export function attachments(message: Message): { files: string[]; keys: string[] } {
  const { kind, item_id: id, space_id: spaceId } = message;
  if (!isMediaKind(kind) || !id || (kind === 'sound' && ownSoundId(id) !== null)) {
    return { files: [], keys: [] };
  }
  if (kind === 'photo') {
    return {
      files: [photoFile(spaceId, id), photoFile(spaceId, id, true)],
      keys: [mediaKey(id), fileKeyKey(id)],
    };
  }
  if (kind === 'voice') {
    return { files: [voiceFile(spaceId, id)], keys: [mediaKey(id), fileKeyKey(id)] };
  }
  return { files: [], keys: [] };
}

/** One flat, safe file name: the server path carries the space id, which the folder says. */
export function localName(spaceId: string, name: string): string {
  return name
    .split('/')
    .filter((part) => part !== spaceId && part !== '..' && part !== '.' && part !== '')
    .join('_');
}
