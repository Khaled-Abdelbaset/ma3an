/**
 * The year-end's rules on the phone (docs/YEAR_END.md). What may be read or written is decided by
 * the server; this only says what to show.
 */
import type { FileKind, YearItem, YearKind, YearWindow } from './types';

export const PHOTO_SIDE = 1280;
export const PHOTO_BYTES = 220 * 1024;
export const CHAT_BYTES = 400 * 1024;
export const VOICE_MAX_MS = 60_000;
export const VOICE_BYTES = 400 * 1024;
export const SONG_BYTES = 4 * 1024 * 1024;
export const VIDEO_MAX_MS = 30_000;
export const VIDEO_BYTES = 8 * 1024 * 1024;
export const QUESTIONS_MAX = 3;
export const CROWNS = [1, 2, 3] as const;

/** What takes words. They may be as long as the two of them like. */
export const TEXT_KINDS: ReadonlySet<YearKind> = new Set([
  'letter',
  'capsule',
  'card',
  'prediction',
  'goal',
  'wish',
  'chat',
  'photo',
  'top',
  'last',
  'question',
  'answer',
  'word',
]);

export const FILE_KIND: Partial<Record<YearKind, FileKind>> = {
  photo: 'image',
  top: 'image',
  last: 'image',
  chat: 'image',
  voice: 'audio',
  song: 'audio',
  video: 'video',
};

export const FILE_BYTES: Partial<Record<YearKind, number>> = {
  photo: PHOTO_BYTES,
  top: PHOTO_BYTES,
  last: PHOTO_BYTES,
  chat: CHAT_BYTES,
  voice: VOICE_BYTES,
  song: SONG_BYTES,
  video: VIDEO_BYTES,
};

/** The one-item kinds, in the order the hub lists them. */
export const SINGLE_KINDS = [
  'letter',
  'word',
  'chat',
  'voice',
  'video',
  'song',
  'prediction',
  'card',
  'goal',
  'capsule',
  'wish',
] as const satisfies readonly YearKind[];

export type Phase =
  /** Nothing to show. */
  | 'none'
  | 'adding'
  /** 11 PM: the report. */
  | 'revealed'
  /** The new year has begun. */
  | 'midnight';

export function phaseOf(window: YearWindow | null, nowMs: number): Phase {
  if (!window || nowMs < Date.parse(window.opensAt)) return 'none';
  if (nowMs < Date.parse(window.revealAt)) return 'adding';
  return nowMs < Date.parse(window.midnightAt) ? 'revealed' : 'midnight';
}

/** The next instant the phase changes, for a timer. Null when it never will. */
export function nextChange(window: YearWindow | null, nowMs: number): number | null {
  if (!window) return null;
  const marks = [window.opensAt, window.revealAt, window.midnightAt].map((at) => Date.parse(at));
  return marks.find((at) => at > nowMs) ?? null;
}

/** The year the entry point is about: the one being added to, else the newest revealed. */
export function currentYear(years: readonly YearWindow[], nowMs: number): YearWindow | null {
  return (
    years.find((w) => phaseOf(w, nowMs) === 'adding') ??
    years.find((w) => phaseOf(w, nowMs) !== 'none') ??
    null
  );
}

/** How long after midnight the surprise opens by itself, and the last photo may be added. */
const MIDNIGHT_DAYS = 7;

/** The last photo is taken when the report ends, so its time starts when all else closes. */
export const lastPhotoOpen = (window: YearWindow, nowMs: number) =>
  nowMs >= Date.parse(window.revealAt) &&
  nowMs < Date.parse(window.midnightAt) + MIDNIGHT_DAYS * 86_400_000;

/** The year whose midnight surprise belongs to an opening of the app at this moment, or null. */
export function midnightYear(years: readonly YearWindow[], nowMs: number): number | null {
  const found = years.find((w) => {
    const since = nowMs - Date.parse(w.midnightAt);
    return since >= 0 && since < MIDNIGHT_DAYS * 86_400_000;
  });
  return found?.year ?? null;
}

/** Past reports, newest first. */
export const revealedYears = (years: readonly YearWindow[], nowMs: number) =>
  years.filter((w) => nowMs >= Date.parse(w.revealAt));

/** By the phone's calendar, is it worth asking the server to open this year? */
export function inSeason(today: string): boolean {
  const [, month, day] = today.split('-').map(Number);
  return month === 12 && day >= 18;
}

/** The home card: the two weeks, and the first week of January to watch the report. */
export function showsEntry(today: string): boolean {
  const [, month, day] = today.split('-').map(Number);
  return inSeason(today) || (month === 1 && day <= 7);
}

export function timeLeft(untilMs: number, nowMs: number) {
  const minutes = Math.max(0, Math.floor((untilMs - nowMs) / 60_000));
  return {
    days: Math.floor(minutes / 1440),
    hours: Math.floor((minutes % 1440) / 60),
    minutes: minutes % 60,
  };
}

/** My items of one year. */
export const mineOf = (items: readonly YearItem[], year: number) =>
  items.filter((item) => item.mine && item.year === year);

/** The partner's questions of this year, with my answer to each. */
export function questionsForMe(items: readonly YearItem[], year: number) {
  return items
    .filter((item) => !item.mine && item.year === year && item.kind === 'question')
    .sort((a, b) => a.slot - b.slot)
    .map((question) => ({
      question,
      answer: items.find((item) => item.mine && item.refId === question.id) ?? null,
    }));
}

/** How my top three is chosen: photos of its own win, else crowns, else not chosen yet. */
export function topMode(mine: readonly YearItem[]): 'own' | 'crown' | null {
  if (mine.some((item) => item.kind === 'top')) return 'own';
  return mine.some((item) => item.crown) ? 'crown' : null;
}

export type Progress = {
  /** Kinds of mine that are there, out of everything there is to add. */
  done: number;
  total: number;
  photos: number;
  letter: boolean;
};

export function progressOf(items: readonly YearItem[], year: number): Progress {
  const mine = mineOf(items, year);
  // A separate top three counts as photos of the year, with or without monthly ones.
  const kinds = new Set<YearKind>(mine.map((item) => (item.kind === 'top' ? 'photo' : item.kind)));
  const all: YearKind[] = ['photo', 'question', ...SINGLE_KINDS];
  return {
    done: all.filter((kind) => kinds.has(kind)).length,
    total: all.length,
    photos: mine.filter((item) => item.kind === 'photo').length,
    letter: kinds.has('letter'),
  };
}

/** How long a picked video or song may be, and how large after compression. */
export function refusal(
  kind: YearKind,
  file: { bytes: number; ms?: number },
): 'long' | 'big' | null {
  const maxMs = kind === 'video' ? VIDEO_MAX_MS : kind === 'voice' ? VOICE_MAX_MS : null;
  // A second of grace: phones report 30.4 s for a 30 s clip.
  if (maxMs && file.ms && file.ms > maxMs + 1000) return 'long';
  const max = FILE_BYTES[kind];
  return max && file.bytes > max ? 'big' : null;
}

/** A video bitrate that lands a clip of this length well under the limit. */
export function videoBitrate(ms: number): number {
  const seconds = Math.max(1, ms / 1000);
  // 85 % of the budget, leaving room for the sound and the container.
  return Math.min(1_600_000, Math.floor((VIDEO_BYTES * 8 * 0.85) / seconds));
}
