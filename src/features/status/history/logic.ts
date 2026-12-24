/** MA3-11 (CP6): the month view of the mood log. No scores, no judgement: only what was set. */
import type { Status } from '../types';

export type Month = { year: number; /** 1 to 12. */ month: number };

/** The week starts on Saturday, as in Egypt. JavaScript counts Sunday as 0. */
export const WEEK_DAYS = [6, 0, 1, 2, 3, 4, 5] as const;

export function monthOf(date: Date): Month {
  return { year: date.getFullYear(), month: date.getMonth() + 1 };
}

export function shiftMonth({ year, month }: Month, by: number): Month {
  return monthOf(new Date(year, month - 1 + by, 1));
}

export function isBefore(a: Month, b: Month): boolean {
  return a.year < b.year || (a.year === b.year && a.month < b.month);
}

const pad = (value: number) => String(value).padStart(2, '0');

export function dayKey({ year, month }: Month, date: number): string {
  return `${year}-${pad(month)}-${pad(date)}`;
}

function daysIn({ year, month }: Month): number {
  return new Date(year, month, 0).getDate();
}

/** The first and last `YYYY-MM-DD` of the month. */
export function monthRange(month: Month): { first: string; last: string } {
  return { first: dayKey(month, 1), last: dayKey(month, daysIn(month)) };
}

/** The calendar as rows of seven; null is a cell outside the month. */
export function monthGrid(month: Month): (number | null)[][] {
  const weekday = new Date(month.year, month.month - 1, 1).getDay();
  const cells: (number | null)[] = Array<null>(WEEK_DAYS.indexOf(weekday as 0)).fill(null);
  for (let date = 1; date <= daysIn(month); date += 1) cells.push(date);
  while (cells.length % 7 !== 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, row) => cells.slice(row * 7, row * 7 + 7));
}

/**
 * Each day's entries of these two people, oldest first. The day is the sender's local day, as
 * stored. Anyone else in the log (a partner who left) is not shown.
 */
export function byDay(rows: Status[], people: string[]): Map<string, Status[]> {
  const days = new Map<string, Status[]>();
  const ordered = rows
    .filter((r) => people.includes(r.user_id))
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  for (const row of ordered) days.set(row.day, [...(days.get(row.day) ?? []), row]);
  return days;
}

/** What a day's cell shows for one person: the last thing they set that day. */
export function lastOf(entries: Status[] | undefined, userId: string): Status | undefined {
  return entries?.filter((r) => r.user_id === userId).at(-1);
}
