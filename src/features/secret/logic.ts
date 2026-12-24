/** MA3-11 (SM1): the rules of a secret message, without React or the network. */

export const SECRET_MAX = 1000;
export const TIMER_MIN = 3;
export const TIMER_MAX = 10;
export const TIMER_DEFAULT = 5;

/**
 * How long the database keeps an opened text for the request that opened it (the same numbers as
 * `open_secret()`): view once two minutes, a timer its seconds plus 15.
 */
const ONCE_KEPT_SECONDS = 120;
const TIMER_SPARE_SECONDS = 15;

/** From `messages.item_id`: null for view once, else the timer's seconds. */
export function secretSeconds(itemId: string): number | null {
  const match = /^timer-(\d+)$/.exec(itemId);
  return match ? Number(match[1]) : null;
}

/** The envelope's row: when it was opened and when the text was removed. */
export type Envelope = { opened_at: string | null; wiped_at: string | null };

/**
 * `sent`: sealed, never opened. `opened`: opened and the server may still hold the text for that
 * one request. `expired`: its time is over and the sweep has not run yet. `wiped`: the text is
 * gone from the database (opened or not).
 */
export type SecretState = 'sent' | 'opened' | 'expired' | 'wiped';

export function secretState(envelope: Envelope, seconds: number | null, now: number): SecretState {
  if (envelope.wiped_at) return 'wiped';
  if (!envelope.opened_at) return 'sent';
  const kept = seconds === null ? ONCE_KEPT_SECONDS : seconds + TIMER_SPARE_SECONDS;
  return now < Date.parse(envelope.opened_at) + kept * 1000 ? 'opened' : 'expired';
}

/** What a bubble says under its envelope. */
export type SecretLine =
  /** Not known yet: the envelope row is still loading. */
  | { key: 'secret.sealed' }
  | { key: 'secret.tapToOpen' }
  | { key: 'secret.waiting' }
  | { key: 'secret.openedAt'; at: string }
  | { key: 'secret.removedUnopened' };

export function secretLine(
  envelope: Envelope | undefined,
  seconds: number | null,
  mine: boolean,
  now: number,
): SecretLine {
  if (!envelope) return { key: 'secret.sealed' };
  if (envelope.opened_at) return { key: 'secret.openedAt', at: envelope.opened_at };
  if (secretState(envelope, seconds, now) === 'wiped') return { key: 'secret.removedUnopened' };
  return { key: mine ? 'secret.waiting' : 'secret.tapToOpen' };
}

/**
 * Whether tapping does anything: a sealed envelope from my partner, or one this app asked to
 * open and never showed (the answer was lost), while the server still keeps it for that request.
 */
export function canOpen(
  envelope: Envelope | undefined,
  seconds: number | null,
  mine: boolean,
  unshown: boolean,
  now: number,
): boolean {
  if (mine || !envelope) return false;
  const state = secretState(envelope, seconds, now);
  return state === 'sent' || (state === 'opened' && unshown);
}

/** How long the reader keeps the text on the screen. */
export function showForMs(seconds: number | null, remainingMs: number): number {
  return seconds === null ? remainingMs : Math.min(seconds * 1000, remainingMs);
}
