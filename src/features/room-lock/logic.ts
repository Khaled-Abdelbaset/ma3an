/** MA3-322: pure rules of the Room's date lock. The answer itself is only checked on the server. */

export const QUESTION_MAX_LENGTH = 200;

/** Every screen of the Room, by route name in the signed-in stack: the lock sits over all. */
export function isRoomRoute(name: string): boolean {
  return /^spaces\/\[id\]\/(room([-/].*)?|make-sticker|date-lock)$/.test(name);
}

/** The Room screens in the soft look: all but the secret ones, which have their own. */
export function isSoftRoute(name: string): boolean {
  return isRoomRoute(name) && !/\/room-secrets?$/.test(name);
}

/** What the person typed, each part on its own. */
export type AnswerFields = {
  day: string;
  month: string;
  year: string;
  hour: string;
  minute: string;
};

export const EMPTY_ANSWER: AnswerFields = { day: '', month: '', year: '', hour: '', minute: '' };

/** `date` is YYYY-MM-DD, `time` HH:MM on a 24-hour clock, or null without a time. */
export type Answer = { date: string; time: string | null };

/** The one text of an answer, as the server writes it for a date lock: it is what gets proved. */
export function answerText(answer: Answer, withTime: boolean): string {
  return withTime && answer.time ? `${answer.date} ${answer.time.slice(0, 5)}` : answer.date;
}

/** Arabic-Indic and Persian digits to Latin, so either keyboard works. */
export function latinDigits(text: string): string {
  return text.replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 0xf));
}

function whole(text: string, min: number, max: number): number | null {
  const digits = latinDigits(text).trim();
  if (!/^\d{1,4}$/.test(digits)) return null;
  const value = Number(digits);
  return value >= min && value <= max ? value : null;
}

const two = (value: number) => String(value).padStart(2, '0');

/** The answer for the server, or null when the date (or the time, if asked) is not a real one. */
export function parseAnswer(fields: AnswerFields, withTime: boolean): Answer | null {
  const day = whole(fields.day, 1, 31);
  const month = whole(fields.month, 1, 12);
  const year = whole(fields.year, 1900, 2100);
  if (day === null || month === null || year === null) return null;
  // 31 April rolls over into May, so the day no longer matches.
  if (new Date(Date.UTC(year, month - 1, day)).getUTCDate() !== day) return null;
  const date = `${year}-${two(month)}-${two(day)}`;
  if (!withTime) return { date, time: null };
  const hour = whole(fields.hour, 0, 23);
  const minute = whole(fields.minute, 0, 59);
  if (hour === null || minute === null) return null;
  return { date, time: `${two(hour)}:${two(minute)}` };
}

/** The chosen day as `YYYY-MM-DD` and time as `HH:MM`, null while not chosen: the picker's form. */
export function pickerValue(fields: AnswerFields): { date: string | null; time: string | null } {
  const { year, month, day, hour, minute } = fields;
  const pad = (value: string) => value.padStart(2, '0');
  return {
    date: year ? `${year}-${pad(month)}-${pad(day)}` : null,
    time: hour ? `${pad(hour)}:${pad(minute)}` : null,
  };
}

/** The picked day, as answer fields. */
export function dateFields(date: string): Pick<AnswerFields, 'day' | 'month' | 'year'> {
  const [year, month, day] = date.split('-').map(Number);
  return { day: String(day), month: String(month), year: String(year) };
}

export function timeFields(time: string): Pick<AnswerFields, 'hour' | 'minute'> {
  const [hour, minute] = time.split(':').map(Number);
  return { hour: String(hour), minute: String(minute) };
}

/** Whole seconds still to wait, from a server answer received at `receivedAt`. */
export function secondsLeft(waitSeconds: number, receivedAt: number, now: number): number {
  return Math.max(0, Math.ceil(waitSeconds - (now - receivedAt) / 1000));
}

export type LockState = {
  hasLock: boolean;
  question: string;
  hasTime: boolean;
  isCreator: boolean;
  hasPartner: boolean;
  triesLeft: number;
  waitSeconds: number;
  iAskedReset: boolean;
  partnerAskedReset: boolean;
  /** When the question or date was last set; null if the database does not say. */
  changedAt: string | null;
};

export type TryResult = { ok: boolean; triesLeft: number; waitSeconds: number };

const record = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};

/** `room_lock_state` returns JSON. Anything unreadable counts as locked, never as open. */
export function parseLockState(value: unknown): LockState {
  const row = record(value);
  return {
    hasLock: row.has_lock !== false,
    question: typeof row.question === 'string' ? row.question : '',
    hasTime: row.has_time === true,
    isCreator: row.is_creator === true,
    hasPartner: row.has_partner === true,
    triesLeft: Number(row.tries_left) || 0,
    waitSeconds: Number(row.wait_seconds) || 0,
    iAskedReset: row.i_asked_reset === true,
    partnerAskedReset: row.partner_asked_reset === true,
    changedAt: typeof row.changed_at === 'string' ? row.changed_at : null,
  };
}

export function parseTryResult(value: unknown): TryResult {
  const row = record(value);
  return {
    ok: row.ok === true,
    triesLeft: Number(row.tries_left) || 0,
    waitSeconds: Number(row.wait_seconds) || 0,
  };
}

/** What is being changed: the question, only the date, or a forgotten lock of the partner's. */
export type LockEdit = 'question' | 'answer' | 'reset';
export type LockStep = 'current' | 'question' | 'date';

/** One screen each. A Room without a lock has no date to remember, and a reset must not ask it. */
export function lockSteps(edit: LockEdit, hasLock: boolean): LockStep[] {
  const steps: LockStep[] = [];
  if (hasLock && edit !== 'reset') steps.push('current');
  if (edit !== 'answer') steps.push('question');
  steps.push('date');
  return steps;
}
