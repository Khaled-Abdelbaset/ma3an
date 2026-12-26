import { type MessageKey, t } from '@/i18n';
import { formatClockTime, toLocalDateString } from '@/lib/date';
import { formatNumber } from '@/lib/format';

import { dayLabel } from '../day-label';
import { MESSAGE_MAX } from '../logic';

export type Repeat = 'none' | 'daily' | 'weekly';

/** What the guided screens collect. Dates and times are the phone's local ones. */
export type Draft = {
  body: string;
  /** `YYYY-MM-DD`; for a repeat, the first day it may go. */
  date: string | null;
  /** `HH:MM`. */
  time: string | null;
  repeat: Repeat;
  /** 0 = Sunday ... 6 = Saturday, for a weekly repeat. */
  weekdays: number[];
  until: string | null;
};

export const EMPTY_DRAFT: Draft = {
  body: '',
  date: null,
  time: null,
  repeat: 'none',
  weekdays: [],
  until: null,
};

export const STEPS = ['write', 'when', 'repeat', 'review'] as const;
export type Step = (typeof STEPS)[number];

/** The server's limit of schedules waiting per person. */
export const MAX_WAITING = 20;

const two = (n: number) => String(n).padStart(2, '0');

export const toTime = (date: Date) => `${two(date.getHours())}:${two(date.getMinutes())}`;

/** The local instant of a day and a clock time. */
export function toInstant(date: string, time: string): Date {
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  return new Date(year, month - 1, day, hour, minute);
}

export type QuickChoice = { id: 'tonight' | 'morning'; date: string; time: string };

/** Ready-made moments, so nobody has to open a picker for the usual ones. */
export function quickChoices(now: Date = new Date()): QuickChoice[] {
  const today = toLocalDateString(now);
  const tomorrow = toLocalDateString(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1),
  );
  const choices: QuickChoice[] = [
    { id: 'tonight', date: today, time: '22:00' },
    { id: 'morning', date: tomorrow, time: '10:00' },
  ];
  return choices.filter((c) => toInstant(c.date, c.time) > now);
}

/**
 * Why this step cannot go on, as a message key, or null when it can. A repeat whose first time
 * has passed today simply starts on its next day.
 */
export function stepError(step: Step, draft: Draft, now: Date = new Date()): MessageKey | null {
  if (step === 'write') {
    const body = draft.body.trim();
    return body.length === 0 || body.length > MESSAGE_MAX ? 'later.err.empty' : null;
  }
  if (step === 'when') {
    if (!draft.date || !draft.time) return 'later.err.pickTime';
    // Checked again with the repeat: a one-time message must be ahead.
    return null;
  }
  if (step === 'repeat' || step === 'review') {
    if (draft.repeat === 'weekly' && draft.weekdays.length === 0) return 'later.err.pickDays';
    if (draft.until && draft.date && draft.until < draft.date) return 'later.err.until';
    if (draft.date && draft.time && !firstSend(draft, now)) return 'later.err.past';
  }
  return null;
}

/** When the first one goes, on the phone's clock; null when the draft gives none. */
export function firstSend(draft: Draft, now: Date = new Date()): Date | null {
  const { date, time, repeat, weekdays, until } = draft;
  if (!date || !time) return null;
  const start = toInstant(date, time);
  if (repeat === 'none') return start > now ? start : null;
  const from = start > now ? start : toInstant(toLocalDateString(now), time);
  // Eight days always contain the next one.
  for (let i = 0; i <= 8; i += 1) {
    const at = new Date(from);
    at.setDate(from.getDate() + i);
    if (until && toLocalDateString(at) > until) return null;
    if (at > now && (repeat === 'daily' || weekdays.includes(at.getDay()))) return at;
  }
  return null;
}

export function toggleDay(days: number[], day: number): number[] {
  return days.includes(day) ? days.filter((d) => d !== day) : [...days, day].sort((a, b) => a - b);
}

/** A stored row, back into the guided screens. */
export function draftFromRow(
  row: {
    body: string;
    repeat: string;
    weekdays: number[];
    start_date: string;
    send_time: string;
    until_date: string | null;
  },
  now: Date = new Date(),
): Draft {
  const repeat = row.repeat === 'daily' || row.repeat === 'weekly' ? row.repeat : 'none';
  const today = toLocalDateString(now);
  return {
    body: row.body,
    // A repeat that began earlier goes on from today; the server refuses old dates.
    date: repeat !== 'none' && row.start_date < today ? today : row.start_date,
    time: row.send_time.slice(0, 5),
    repeat,
    weekdays: [...row.weekdays],
    until: row.until_date,
  };
}

/** "Once", "Every day", "Every Sunday and Friday", with the end day when there is one. */
export function describeRepeat(repeat: string, weekdays: number[], until: string | null): string {
  if (repeat === 'none') return t('later.repeat.once');
  const base =
    repeat === 'daily' || weekdays.length === 7
      ? t('later.repeat.daily')
      : t('later.repeat.onDays', {
          days: weekdays
            .map((d) => t(`todayUi.day.long.${d}` as MessageKey))
            .join(t('later.listJoin')),
        });
  return until ? t('later.repeat.until', { repeat: base, day: dayLabel(until) }) : base;
}

/** "Tomorrow at 8:00 AM" / "Today at ..." / "Friday 2/1 at ...". */
export function describeMoment(at: Date, now: Date = new Date()): string {
  const day = toLocalDateString(at);
  const tomorrow = toLocalDateString(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1),
  );
  return t('later.moment', {
    day: day === tomorrow ? t('later.tomorrow') : dayLabel(day, now),
    time: formatClockTime(at),
  });
}

/** "7/20" with "20 of 20" style counting for the list header. */
export function countLabel(count: number): string {
  return t('later.count', { count: formatNumber(count), max: formatNumber(MAX_WAITING) });
}

/** A message for a failed schedule call. The database answers with plain codes. */
export function scheduleError(message: string | undefined): string {
  const text = message ?? '';
  if (/past_time/.test(text)) return t('later.err.past');
  if (/scheduled_limit/.test(text)) return t('later.err.limit', { max: formatNumber(MAX_WAITING) });
  if (/rate_limited/.test(text)) return t('later.err.tooMany');
  if (/no_partner/.test(text)) return t('room.err.noPartner');
  if (/not_found/.test(text)) return t('later.err.gone');
  if (/not_member|not_couple/.test(text)) return t('room.err.notMember');
  if (/network|fetch|timeout/i.test(text)) return t('room.err.network');
  return t('later.err.generic');
}

/** What the sender knows about an arrived message. "Seen" only if the receiver shares it. */
export function arrivalStatus(row: {
  received_at: string | null;
  seen_at: string | null;
}): 'sent' | 'delivered' | 'seen' {
  if (row.seen_at) return 'seen';
  return row.received_at ? 'delivered' : 'sent';
}

/** Up to when the Received tab marks as seen: the newest arrival from my partner on the screen. */
export function seenUpTo(
  list: { sender_id: string; delivered_at: string }[],
  myId: string,
): string | null {
  // The list is newest first.
  return list.find((row) => row.sender_id !== myId)?.delivered_at ?? null;
}

/**
 * The arrival to pop up for an `open` route param: that one, or for 'new' my partner's newest
 * (the list is newest first). Only theirs: my own never "arrives" for me.
 */
export function pickArrival<T extends { id: string; sender_id: string }>(
  list: T[],
  myId: string,
  open: string,
): T | null {
  const theirs = list.filter((row) => row.sender_id !== myId);
  return (open === 'new' ? theirs[0] : theirs.find((row) => row.id === open)) ?? null;
}
