import type { IconName } from '@/components/ui';

import type { OwnSoundItem } from '../media/logic';

/**
 * MA3-11 (R3-6): the pure rules of the sounds a couple makes for its own Room. The limits repeat
 * what the database enforces (`add_room_sound`, the bucket), so the phone can refuse early.
 */

export const SOUNDS_BUCKET = 'room-sounds';

export const SOUND_MAX_BYTES = 500 * 1024;
export const SOUND_MAX_MS = 30_000;
/** Encoders pad the end: a 30-second sound may measure a little more. */
export const SOUND_GRACE_MS = 500;
/** A kiss is short, but shorter than this is a slip of the finger. */
export const SOUND_MIN_MS = 300;
export const SOUNDS_PER_ROOM = 20;
export const SOUND_NAME_MAX = 30;

/** What we accept, and the type each is stored as. */
export const SOUND_TYPES = {
  m4a: 'audio/mp4',
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
} as const;
export type SoundFormat = keyof typeof SOUND_TYPES;

/** A sound on this phone, ready to be named. `id` is new for every take. */
export type SoundTake = {
  id: string;
  uri: string;
  format: SoundFormat;
  bytes: number;
  durationMs: number;
  waveform: number[];
};

/**
 * The format read from the first bytes: a file's name and declared type can both be wrong. Null
 * for anything else (raw AAC, FLAC, AMR and so on).
 */
export function sniffFormat(head: Uint8Array): SoundFormat | null {
  const text = (from: number, to: number) => String.fromCharCode(...head.subarray(from, to));
  if (text(4, 8) === 'ftyp') return 'm4a';
  if (text(0, 4) === 'OggS') return 'ogg';
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WAVE') return 'wav';
  if (text(0, 3) === 'ID3') return 'mp3';
  // An MPEG audio frame. Layer bits 00 would be raw AAC, which looks almost the same.
  if (head[0] === 0xff && (head[1] & 0xe0) === 0xe0 && (head[1] & 0x06) !== 0) return 'mp3';
  return null;
}

export type SoundProblem = 'tooShort' | 'tooLong' | 'tooBig' | 'type';

/** Why a sound cannot be kept, or null. Length first: it is the easier one to put right. */
export function soundProblem(sound: {
  bytes: number;
  durationMs: number;
  format: SoundFormat | null;
}): SoundProblem | null {
  if (sound.format === null) return 'type';
  if (sound.durationMs > SOUND_MAX_MS + SOUND_GRACE_MS) return 'tooLong';
  if (sound.bytes > SOUND_MAX_BYTES) return 'tooBig';
  if (sound.durationMs < SOUND_MIN_MS) return 'tooShort';
  return null;
}

export function soundPath(spaceId: string, id: string, format: string): string {
  return `${spaceId}/${id}.${format}`;
}

/** What a message stores for one of our sounds. */
export function ownSoundItem(id: string): OwnSoundItem {
  return `u/${id}`;
}

/** The sound's id in a message, or null for a built-in one. */
export function ownSoundId(item: string): string | null {
  return /^u\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/.exec(item)?.[1] ?? null;
}

/** The name as it is saved: one line, single spaces. Empty when there is nothing to save. */
export function cleanName(name: string): string {
  return name.replace(/\s+/g, ' ').trim().slice(0, SOUND_NAME_MAX).trim();
}

/** The pictures to choose from. The database keeps the id, so a picture can change here. */
export const SOUND_ICONS = {
  heart: 'heart',
  kiss: 'heart-multiple',
  laugh: 'emoticon-lol-outline',
  wink: 'emoticon-wink-outline',
  song: 'music-note',
  voice: 'microphone',
  star: 'star-four-points',
  flower: 'flower-tulip',
  moon: 'moon-waning-crescent',
  sun: 'white-balance-sunny',
  coffee: 'coffee',
  cat: 'cat',
} as const satisfies Record<string, IconName>;
export type SoundIcon = keyof typeof SOUND_ICONS;
export const SOUND_ICON_IDS = Object.keys(SOUND_ICONS) as SoundIcon[];

/** The picture of a saved sound; one from a newer app shows a music note. */
export function soundIcon(id: string): IconName {
  return Object.hasOwn(SOUND_ICONS, id) ? SOUND_ICONS[id as SoundIcon] : 'music-note';
}

export type SoundStep = 'start' | 'record' | 'listen' | 'name' | 'icon' | 'done';

/** One screen back, or null to leave. A saved sound has nothing to go back to. */
export function stepBefore(step: SoundStep): SoundStep | null {
  switch (step) {
    case 'record':
    case 'listen':
      return 'start';
    case 'name':
      return 'listen';
    case 'icon':
      return 'name';
    default:
      return null;
  }
}
