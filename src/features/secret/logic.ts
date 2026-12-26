/** MA3-11 (SM1): the rules of a secret message, without React or the network. */

export const SECRET_MAX = 1000;
export const TIMER_MIN = 3;
export const TIMER_MAX = 10;
export const TIMER_DEFAULT = 5;

/**
 * How long the database keeps opened words for the request that opened them (the same numbers as
 * `open_secret()`): view once two minutes, a timer its seconds plus 30.
 */
const ONCE_KEPT_SECONDS = 120;
const TIMER_SPARE_SECONDS = 30;

/**
 * The opening, in ms, one part after the other: the seal goes, the flap lifts, the letter rises,
 * the words fade in. The timer starts after the last one, so all of it has to fit in the spare
 * seconds above.
 */
export const OPENING = { seal: 220, flap: 560, letter: 700, words: 900 } as const;

/** A voice note instead of words: this long at most, and this big (the database checks too). */
export const VOICE_SECRET_MAX_MS = 10_000;
export const VOICE_SECRET_MIN_MS = 1000;
export const VOICE_SECRET_MAX_BYTES = 100 * 1024;

/** The audio as the player takes it, straight from memory: no file is written to play it. */
export function voiceUri(base64: string): string {
  return `data:audio/mp4;base64,${base64}`;
}

export type Secret = {
  id: string;
  sender_id: string;
  /** `text`, `voice` or `sticker`. */
  kind: string;
  /** Null = view once. */
  seconds: number | null;
  sent_at: string;
  opened_at: string | null;
  /** The words are gone from the database. */
  wiped_at: string | null;
  taken_back_at: string | null;
  /** The key that can open it, when encrypted. */
  recipient_key?: string | null;
  /** How many times it may be opened (1 to 5), and how many of them were used. */
  max_opens?: number;
  opens_used?: number;
  /** Still to be opened, and the phone it was encrypted for is gone. */
  lost?: boolean;
};

/** The most openings a sender may give, and the fewest worth choosing. */
export const OPENS_MIN = 2;
export const OPENS_MAX = 5;

/** How many times it can still be opened, for one with several. 0 for a view-once or a timer. */
export function opensLeft(secret: Secret): number {
  const max = secret.max_opens ?? 1;
  if (max <= 1 || secret.wiped_at || secret.taken_back_at) return 0;
  return Math.max(0, max - (secret.opens_used ?? 0));
}

/** Sealed: nobody has read it and it can still be opened. */
export function isSealed(secret: Secret): boolean {
  return !secret.opened_at && !secret.wiped_at && !secret.taken_back_at;
}

/**
 * Whether I can open it: a sealed one from my partner, or one this app asked to open and never
 * showed (`unshown`: the answer was lost), while the server still keeps it for that request.
 */
export function canOpen(secret: Secret, myId: string, unshown: boolean, now: number): boolean {
  if (secret.sender_id === myId || secret.lost) return false;
  if (isSealed(secret) || opensLeft(secret) > 0) return true;
  if (!unshown || !secret.opened_at || secret.wiped_at) return false;
  const kept = secret.seconds === null ? ONCE_KEPT_SECONDS : secret.seconds + TIMER_SPARE_SECONDS;
  return now < Date.parse(secret.opened_at) + kept * 1000;
}

/**
 * The two lists of the screen: `forMe` in the order they were sent, to open one by one, and the
 * history, where one with opens left is opened again: my sealed ones first, then the latest opened. A secret taken back is in neither, and
 * one that vanished unread is only its sender's to know.
 */
export function splitSecrets(
  list: Secret[],
  myId: string,
  isUnshown: (id: string) => boolean,
  now: number,
): { forMe: Secret[]; history: Secret[] } {
  const forMe: Secret[] = [];
  const history: Secret[] = [];
  for (const secret of list) {
    if (secret.taken_back_at) continue;
    const unshown = isUnshown(secret.id);
    const waiting = !secret.opened_at || unshown;
    if (waiting && canOpen(secret, myId, unshown, now)) forMe.push(secret);
    else if (secret.opened_at || secret.sender_id === myId || secret.lost) history.push(secret);
  }
  const at = (secret: Secret) => Date.parse(secret.opened_at ?? secret.sent_at);
  forMe.sort((a, b) => Date.parse(a.sent_at) - Date.parse(b.sent_at));
  history.sort((a, b) => Number(isSealed(b)) - Number(isSealed(a)) || at(b) - at(a));
  return { forMe, history };
}

/**
 * How long the words stay on the screen, counted from when they are fully visible. `sinceOpened`
 * is what the opening took of the time the server still keeps them.
 */
export function showForMs(
  seconds: number | null,
  remainingMs: number,
  sinceOpened: number,
): number {
  const left = Math.max(0, remainingMs - sinceOpened);
  return seconds === null ? left : Math.min(seconds * 1000, left);
}

/**
 * Whether there is something to send from this step. A voice is still the content on the step that
 * asks how it vanishes, where there are no words and no sticker.
 */
export function hasContent(step: string, voice: boolean, sticker: boolean, text: string): boolean {
  if (step === 'record') return voice;
  return voice || sticker || text.trim() !== '';
}
