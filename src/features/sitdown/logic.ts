/** Pure rules of the sit-down: its days, whose move it is, and what is on a day. */
import { addDays } from '@/features/dates/logic';

import type { SitCycle, SitItem, SitPromise } from './types';

const pad = (value: number) => String(value).padStart(2, '0');

/** That day of a month (1 is January), or its last day when the month is shorter. */
export function sitDayIn(year: number, month: number, dayOfMonth: number): string {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${pad(month)}-${pad(Math.min(dayOfMonth, last))}`;
}

/** The first sit-down day that is `from` or later. */
export function nextSitDay(dayOfMonth: number, from: string): string {
  const [year, month] = from.split('-').map(Number);
  const here = sitDayIn(year, month, dayOfMonth);
  if (here >= from) return here;
  return month === 12 ? sitDayIn(year + 1, 1, dayOfMonth) : sitDayIn(year, month + 1, dayOfMonth);
}

/**
 * The day of the sit-down after this one. Sitting early or late does not give two in one month:
 * it is the first usual day after both this month's usual day and today.
 */
export function followingSitDay(dayOfMonth: number, dueDay: string, today: string): string {
  const after = dueDay > today ? dueDay : today;
  return nextSitDay(dayOfMonth, addDays(after, 1));
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** Every day from `from` to `to`, both included; at least `from`. */
export function dayRange(from: string, to: string): string[] {
  const length = Math.max(0, Math.min(daysBetween(from, to), 120)) + 1;
  return Array.from({ length }, (_, i) => addDays(from, i));
}

export type LiveStep =
  /** Nobody has pressed start. */
  | 'start'
  /** My thank-you comes first. */
  | 'thanks'
  | 'thanksWait'
  /** A card is on both screens. */
  | 'card'
  | 'myTurn'
  | 'theirTurn'
  /** Neither has anything left: the letter, a date, the picture. */
  | 'closing'
  | 'ended';

export function liveStep(cycle: SitCycle, items: readonly SitItem[], userId: string): LiveStep {
  if (cycle.endedAt) return 'ended';
  if (!cycle.startedAt) return 'start';
  const thanks = items.filter((item) => item.slot === 'thanks');
  if (!thanks.some((item) => item.authorId === userId)) return 'thanks';
  if (!thanks.some((item) => item.authorId !== userId)) return 'thanksWait';
  if (cycle.cardId) return 'card';
  if (cycle.turn === userId) return 'myTurn';
  return cycle.turn ? 'theirTurn' : 'closing';
}

const isCard = (item: SitItem) => item.slot === 'note' || item.slot === 'face';

const byDay = (a: SitItem, b: SitItem) =>
  a.day.localeCompare(b.day) || a.createdAt.localeCompare(b.createdAt);

/** Mine that are not on the table yet, oldest day first. */
export function myDeck(items: readonly SitItem[]): SitItem[] {
  return items.filter((item) => item.mine && isCard(item) && !item.shownAt).sort(byDay);
}

/** Set aside, waiting at the end, in the order they were set aside. */
export function laterCards(items: readonly SitItem[]): SitItem[] {
  return items
    .filter((item) => isCard(item) && item.laterAt)
    .sort((a, b) => (a.laterAt ?? '').localeCompare(b.laterAt ?? ''));
}

/** A shuffle that stays the same for one seed, so a re-render does not reorder the deck. */
export function shuffled<T extends { id: string }>(cards: readonly T[], seed: number): T[] {
  const rank = (id: string) => {
    let hash = seed;
    for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) % 1_000_003;
    return hash;
  };
  return [...cards].sort((a, b) => rank(a.id) - rank(b.id) || a.id.localeCompare(b.id));
}

export type DayContent = { day: string; items: SitItem[] };

/** The days of a month with what bloomed on each. Quiet days are days too. */
export function monthDays(items: readonly SitItem[], from: string, to: string): DayContent[] {
  const bloom = items.filter(isCard);
  const first = bloom.reduce((day, item) => (item.day < day ? item.day : day), from);
  const last = bloom.reduce((day, item) => (item.day > day ? item.day : day), to);
  return dayRange(first, last).map((day) => ({
    day,
    items: bloom.filter((item) => item.day === day).sort(byDay),
  }));
}

/** Done first is not the point: what is still open comes first. */
export function sortPromises(promises: readonly SitPromise[]): SitPromise[] {
  return [...promises].sort(
    (a, b) => Number(!!a.doneAt) - Number(!!b.doneAt) || a.createdAt.localeCompare(b.createdAt),
  );
}

/**
 * The days of a past month to walk through. As a film it may be watched side by side, so it holds
 * only what was shown; swiping it myself also finds what I kept to myself.
 */
export function walkDays(
  items: readonly SitItem[],
  from: string,
  to: string,
  film: boolean,
): DayContent[] {
  const seen = film ? items.filter((item) => item.shownAt) : items;
  return monthDays(seen, from, to);
}

/** The sky moves from the first day to the last: dusk, dawn, day, night. */
export function skyFor(index: number, total: number, skies = 4): number {
  return Math.min(skies - 1, Math.floor((index / Math.max(1, total)) * skies));
}

/** The film of the year opens after this many sit-downs. */
export const YEAR = 12;
