/**
 * MA3-11: the pure rules of the Room's photos, voice notes and sounds. The limits repeat what
 * the database enforces (`send_media_message`, the bucket), so the phone can refuse early.
 */

export const MEDIA_BUCKET = 'room-media';

export const PHOTO_MAX_BYTES = 400 * 1024;
export const THUMB_MAX_BYTES = 40 * 1024;
export const VOICE_MAX_BYTES = 700 * 1024;
/** Decision Q6: voice notes up to two minutes. */
export const VOICE_MAX_MS = 120_000;
/** Shorter than this is a slip of the finger. */
export const VOICE_MIN_MS = 1000;
export const THUMB_SIDE = 320;
export const WAVE_BARS = 32;

export const SOUND_IDS = ['heartbeat', 'kiss', 'chime', 'bird', 'knock'] as const;
export type SoundId = (typeof SOUND_IDS)[number];

export function isSoundId(id: string): id is SoundId {
  return (SOUND_IDS as readonly string[]).includes(id);
}

/** One of the couple's own sounds in a message: `u/<id>` (see `../sounds/logic`). */
export type OwnSoundItem = `u/${string}`;
export type SoundItem = SoundId | OwnSoundItem;

export type MediaKind = 'photo' | 'voice' | 'sound';

export function isMediaKind(kind: string): kind is MediaKind {
  return kind === 'photo' || kind === 'voice' || kind === 'sound';
}

/** A photo on this phone that is being sent. */
export type LocalPhoto = {
  uri: string;
  thumbUri: string;
  width: number;
  height: number;
};

export type LocalVoice = { uri: string; durationMs: number; waveform: number[] };

export type MessageMedia = {
  kind: MediaKind;
  /** The media id of a photo or voice note, else the built-in sound's name or `u/<id>`. */
  id: string;
  /** Only while it is being sent. */
  photo?: LocalPhoto;
  voice?: LocalVoice;
  /** 0 to 1 while uploading. */
  progress?: number;
};

export function photoPath(spaceId: string, id: string, thumb = false): string {
  return `${spaceId}/photo/${id}${thumb ? '_thumb' : ''}.jpg`;
}

export function voicePath(spaceId: string, id: string): string {
  return `${spaceId}/voice/${id}.m4a`;
}

/**
 * MA3-322 (V7-10): the time and ticks sit inside the message's box, as on a text message. A
 * picture and a little sound (V10-4) have no box, so theirs stay under them.
 */
export function stampInBox(kind: MediaKind, cleared: boolean): boolean {
  return kind === 'voice' || cleared;
}

/** The sizes and qualities tried, best first, until the photo is small enough. */
export const PHOTO_STEPS = [
  { side: 2048, quality: 0.7 },
  { side: 1600, quality: 0.8 },
  { side: 1600, quality: 0.7 },
  { side: 1600, quality: 0.55 },
  { side: 1280, quality: 0.5 },
  { side: 1024, quality: 0.45 },
  { side: 800, quality: 0.4 },
] as const;

/** The resize that makes the longer side at most `side`; never enlarges. */
export function resizeFor(width: number, height: number, side: number) {
  if (Math.max(width, height) <= side) return null;
  return width >= height ? { width: side } : { height: side };
}

/** A loudness in decibels (-60 and below is silence) as a bar of 0 to 100. */
export function loudness(db: number): number {
  if (!Number.isFinite(db)) return 0;
  return Math.round(Math.min(1, Math.max(0, (db + 60) / 60)) * 100);
}

/** The samples of a recording as `bars` bars, each the loudest of its stretch. */
export function toBars(samples: number[], bars = WAVE_BARS): number[] {
  if (samples.length === 0) return [];
  return Array.from({ length: bars }, (_, i) => {
    const from = Math.floor((i * samples.length) / bars);
    const to = Math.max(from + 1, Math.floor(((i + 1) * samples.length) / bars));
    return Math.max(...samples.slice(from, to));
  });
}

export const SPEEDS = [1, 1.5, 2] as const;

export function nextSpeed(speed: number): number {
  const at = SPEEDS.indexOf(speed as (typeof SPEEDS)[number]);
  return SPEEDS[(at + 1) % SPEEDS.length];
}

/** Minutes and seconds, as numbers for the caller to format. */
export function clockParts(ms: number): { minutes: number; seconds: number } {
  const total = Math.max(0, Math.round(ms / 1000));
  return { minutes: Math.floor(total / 60), seconds: total % 60 };
}

export type StorageLevel = 'ok' | 'warn' | 'full';

/** X8: warn at 80 %, refuse at 100 %. */
export function storageLevel(percent: number): StorageLevel {
  if (percent >= 100) return 'full';
  return percent >= 80 ? 'warn' : 'ok';
}

/** Bytes as megabytes with one decimal; anything stored shows at least 0.1. */
export function megabytes(bytes: number): number {
  if (bytes <= 0) return 0;
  return Math.max(0.1, Math.round((bytes / (1024 * 1024)) * 10) / 10);
}
