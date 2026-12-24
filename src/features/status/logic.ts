import type { MoodId } from '@/constants/mood-colors';

import type { ExpiryChoice, Status } from './types';

/**
 * The nine preset statuses (docs/DESIGN_AND_ANIMATIONS.md §2). Only the id is stored, so the
 * words follow the reader's language.
 */
export const PRESETS = [
  { id: 'love', emoji: '❤️' },
  { id: 'miss_you', emoji: '🥺' },
  { id: 'happy', emoji: '😊' },
  { id: 'sad', emoji: '😢' },
  { id: 'angry', emoji: '😠' },
  { id: 'waiting', emoji: '⏳' },
  { id: 'at_work', emoji: '💼' },
  { id: 'studying', emoji: '📚' },
  { id: 'sleeping', emoji: '😴' },
] as const;

export type PresetId = (typeof PRESETS)[number]['id'];

export function presetOf(id: string | null) {
  return PRESETS.find((p) => p.id === id);
}

/** The words of a custom status. The database allows 80; the chip has room for less. */
export const LABEL_MAX = 60;
/** The database limit for the emoji, in code points. */
export const EMOJI_MAX = 16;

export function isActive(status: Status, now: number): boolean {
  return status.expires_at === null || Date.parse(status.expires_at) > now;
}

/** A person's newest entry, expired or not. */
export function newestOf(rows: Status[], userId: string): Status | undefined {
  return rows
    .filter((r) => r.user_id === userId)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0];
}

/**
 * A person's status now. Only their newest entry counts: when it expires, an older one does not
 * come back.
 */
export function currentOf(rows: Status[], userId: string, now: number): Status | null {
  const newest = newestOf(rows, userId);
  return newest && isActive(newest, now) ? newest : null;
}

/**
 * The statuses showing now, the winner first: the latest unexpired status, then the other
 * partner's if it is still active. Empty means the default (no status).
 */
export function showing(rows: Status[], now: number): Status[] {
  const people = [...new Set(rows.map((r) => r.user_id))];
  return people
    .map((id) => currentOf(rows, id, now))
    .filter((s): s is Status => s !== null)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
}

/**
 * The mood the Room takes (MA3-10, docs/DESIGN_AND_ANIMATIONS.md §2): that of the winning
 * status, or null for the default theme. A status in the person's own words is `custom`, and so
 * is a preset this version does not know.
 */
export function moodOf(rows: Status[], now: number): MoodId | null {
  const winner = showing(rows, now)[0];
  if (!winner) return null;
  return presetOf(winner.preset_id)?.id ?? 'custom';
}

/** Setting a status once a day is that day's mood check-in. `day` is the local `YYYY-MM-DD`. */
export function checkedIn(rows: Status[], userId: string, day: string): boolean {
  return newestOf(rows, userId)?.day === day;
}

/** When the next showing status runs out, or null. The screen redraws then. */
export function nextExpiry(rows: Status[], now: number): number | null {
  const times = rows
    .map((r) => (r.expires_at ? Date.parse(r.expires_at) : NaN))
    .filter((t) => t > now);
  return times.length > 0 ? Math.min(...times) : null;
}

/** The duration sent to the server, or null to keep the status until it is replaced. */
export function expiryMinutes(choice: ExpiryChoice, now: Date = new Date()): number | null {
  if (choice === 'none') return null;
  if (choice === 'hour') return 60;
  if (choice === 'fourHours') return 240;
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return Math.max(1, Math.ceil((midnight.getTime() - now.getTime()) / 60_000));
}

export type CustomProblem = 'emoji' | 'label' | 'labelTooLong';

/** Checks a custom status before it is sent. An emoji is anything that is not letters or digits. */
export function validateCustom(emoji: string, label: string): CustomProblem | null {
  const icon = emoji.trim();
  if (!icon || [...icon].length > EMOJI_MAX || /[A-Za-z0-9\u0600-\u06FF\s]/.test(icon)) {
    return 'emoji';
  }
  const words = [...label.trim()].length;
  if (words === 0) return 'label';
  return words > LABEL_MAX ? 'labelTooLong' : null;
}

/**
 * What a status circle shows: the emoji with the name under it, or the name inside when there
 * is no emoji. Empty when there is no status.
 */
export function statusFace(
  status: { emoji: string; label: string } | null,
): { kind: 'empty' } | { kind: 'emoji' | 'words'; circle: string; below: string } {
  const emoji = status?.emoji.trim() ?? '';
  const label = status?.label.trim() ?? '';
  if (emoji) return { kind: 'emoji', circle: emoji, below: label };
  return label ? { kind: 'words', circle: label, below: '' } : { kind: 'empty' };
}

/** A custom status message carries "emoji words" as its text. */
export function splitCustomMessage(body: string): { emoji: string; label: string } {
  const space = body.indexOf(' ');
  return space < 0
    ? { emoji: body, label: '' }
    : { emoji: body.slice(0, space), label: body.slice(space + 1) };
}
