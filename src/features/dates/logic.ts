/**
 * CP2/CP3: pure rules of the couple's special dates. A day is `YYYY-MM-DD` on the phone's local
 * calendar, so all counting is done on calendar days (never on hours, which DST would bend).
 */

export const TITLE_MAX = 60;
export const MILESTONES = [100, 365, 500, 1000];
export const REMINDER_OFFSETS = [0, 1, 3, 7, 30] as const;
export const DEFAULT_OFFSETS = [0, 1];
export const DATE_ICONS = ['heart', 'ring', 'cake', 'plane', 'star'] as const;

export type DateIcon = (typeof DATE_ICONS)[number];
export type DateKind = 'countdown' | 'anniversary' | 'together';

export type SpecialDate = {
  id: string;
  spaceId: string;
  title: string;
  /** For an anniversary, the first one. */
  date: string;
  /** `HH:MM` on a 24-hour clock, on the phone's local day; null means all day. */
  time: string | null;
  kind: DateKind;
  icon: DateIcon;
  offsets: number[];
  showOnHome: boolean;
};

/** A row of `special_dates`, as far as the app reads it. */
export type SpecialDateRow = {
  id: string;
  space_id: string;
  title: string;
  date: string;
  /** `HH:MM:SS` as Postgres returns it; absent in a row version 6 sealed. */
  at_time?: string | null;
  repeat: string;
  direction: string;
  icon: string;
  reminder_offsets: number[];
  show_on_home: boolean;
};

export function dateFromRow(row: SpecialDateRow): SpecialDate {
  return {
    id: row.id,
    spaceId: row.space_id,
    title: row.title,
    date: row.date,
    time: row.at_time?.slice(0, 5) ?? null,
    kind:
      row.repeat === 'yearly'
        ? 'anniversary'
        : row.direction === 'since'
          ? 'together'
          : 'countdown',
    icon: (DATE_ICONS as readonly string[]).includes(row.icon) ? (row.icon as DateIcon) : 'heart',
    offsets: row.reminder_offsets,
    showOnHome: row.show_on_home,
  };
}

/** How a kind is stored. */
export function kindColumns(kind: DateKind): { repeat: string; direction: string } {
  return {
    repeat: kind === 'anniversary' ? 'yearly' : 'none',
    direction: kind === 'together' ? 'since' : 'until',
  };
}

function parts(day: string): [number, number, number] {
  const [year, month, date] = day.split('-').map(Number);
  return [year, month, date];
}

const pad = (value: number, width: number) => String(value).padStart(width, '0');

function toDay(utc: number): string {
  const d = new Date(utc);
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1, 2)}-${pad(d.getUTCDate(), 2)}`;
}

function toUtc(day: string): number {
  const [year, month, date] = parts(day);
  return Date.UTC(year, month - 1, date);
}

export function addDays(day: string, count: number): string {
  return toDay(toUtc(day) + count * 86_400_000);
}

/** Whole calendar days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to) - toUtc(from)) / 86_400_000);
}

/** The anniversary of `date` in `year`. 29 February is kept on 28 February in other years. */
function inYear(date: string, year: number): string {
  const [, month, day] = parts(date);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(Math.min(day, last), 2)}`;
}

/** The first yearly occurrence on or after `from`; a date still ahead is its own first one. */
export function nextAnniversary(date: string, from: string): string {
  if (date >= from) return date;
  const year = parts(from)[0];
  const thisYear = inYear(date, year);
  return thisYear >= from ? thisYear : inYear(date, year + 1);
}

export type DateView = {
  date: SpecialDate;
  /** The next day worth marking: the countdown's day, the anniversary, or the next milestone. */
  next: string | null;
  /** Days from today to `next`; 0 is today. Null when nothing is ahead. */
  daysToNext: number | null;
  /** Days since the start of a "days together" date; 0 on the first day. */
  elapsed: number;
  /** Which anniversary `next` is (0 for the first day itself). */
  years: number;
  /** The milestone reached exactly today. */
  milestone: number | null;
  /** The milestone `next` stands for. */
  nextMilestone: number | null;
  passed: boolean;
  /** Today is the day: the banner shows. */
  isToday: boolean;
};

export function viewDate(date: SpecialDate, today: string): DateView {
  const view: DateView = {
    date,
    next: null,
    daysToNext: null,
    elapsed: 0,
    years: 0,
    milestone: null,
    nextMilestone: null,
    passed: false,
    isToday: false,
  };

  if (date.kind === 'together') {
    view.elapsed = Math.max(0, daysBetween(date.date, today));
    view.milestone = MILESTONES.find((m) => m === view.elapsed) ?? null;
    view.nextMilestone = MILESTONES.find((m) => m >= view.elapsed) ?? null;
    if (view.nextMilestone !== null) view.next = addDays(date.date, view.nextMilestone);
    view.isToday = view.milestone !== null;
  } else if (date.kind === 'anniversary') {
    view.next = nextAnniversary(date.date, today);
    view.years = parts(view.next)[0] - parts(date.date)[0];
    view.isToday = view.next === today;
  } else if (date.date >= today) {
    view.next = date.date;
    view.isToday = date.date === today;
  } else {
    view.passed = true;
  }

  if (view.next !== null) view.daysToNext = daysBetween(today, view.next);
  return view;
}

/** Today's first, then by how soon; "days together" keeps to the top; passed countdowns last. */
export function sortDates(dates: readonly SpecialDate[], today: string): DateView[] {
  const rank = (v: DateView) => (v.isToday ? 0 : v.date.kind === 'together' ? 1 : v.passed ? 3 : 2);
  return dates
    .map((date) => viewDate(date, today))
    .sort(
      (a, b) =>
        rank(a) - rank(b) ||
        (a.daysToNext ?? Infinity) - (b.daysToNext ?? Infinity) ||
        // Within a day, all day comes first, then by the clock.
        (a.date.time ?? '').localeCompare(b.date.time ?? '') ||
        a.date.title.localeCompare(b.date.title),
    );
}

/**
 * The dates as the "Our dates" list shows them: today's, then what has a day ahead (soonest
 * first, a "days together" date at its next milestone), then what has none left.
 */
export function listDates(dates: readonly SpecialDate[], today: string) {
  const views = sortDates(dates, today);
  const coming = views
    .filter((v) => !v.isToday && v.daysToNext !== null)
    // `sortDates` keeps "days together" on top; here it takes its place by its day.
    .sort((a, b) => (a.daysToNext ?? 0) - (b.daysToNext ?? 0));
  return {
    today: views.filter((v) => v.isToday),
    coming,
    rest: views.filter((v) => !v.isToday && v.daysToNext === null),
  };
}

/** How far off a time later today is; `now` once it has come. */
export function startsIn(
  time: string,
  now: Date,
): { unit: 'hours' | 'minutes'; count: number } | { unit: 'now' } {
  const [hour, minute] = time.split(':').map(Number);
  const left = hour * 60 + minute - (now.getHours() * 60 + now.getMinutes());
  if (left <= 0) return { unit: 'now' };
  return left < 60
    ? { unit: 'minutes', count: left }
    : { unit: 'hours', count: Math.floor(left / 60) };
}

/** The "days together" date a couple counts from: the earliest one. */
export function firstTogether(dates: readonly SpecialDate[]): SpecialDate | null {
  return dates
    .filter((date) => date.kind === 'together')
    .reduce<SpecialDate | null>(
      (first, date) => (first === null || date.date < first.date ? date : first),
      null,
    );
}

/** What home may show: only dates the couple chose to show outside the lock. */
export function homeDates(dates: readonly SpecialDate[], today: string) {
  const shown = dates.filter((date) => date.showOnHome);
  const views = sortDates(shown, today);
  return {
    today: views.filter((v) => v.isToday),
    together: firstTogether(shown),
    next:
      views.find((v) => v.date.kind !== 'together' && !v.isToday && v.daysToNext !== null) ?? null,
  };
}

/**
 * V10-19: nobody picks a kind. The day decides it, with one switch: `yearly` is an anniversary,
 * otherwise a day gone by counts "days together" and today or later counts down. A saved date
 * keeps its kind while the change still fits it, so renaming a passed countdown, or a "days
 * together" date started today, does not turn it into something else.
 */
export function kindFor(
  day: string,
  yearly: boolean,
  today: string,
  saved?: Pick<SpecialDate, 'date' | 'kind'>,
): DateKind {
  if (yearly) return 'anniversary';
  if (saved && saved.kind !== 'anniversary') {
    if (saved.date === day) return saved.kind;
    if (saved.kind === 'together' && day <= today) return 'together';
  }
  return day < today ? 'together' : 'countdown';
}

/** An offset switched on or off, kept in order. */
export function toggleOffset(offsets: readonly number[], offset: number): number[] {
  return offsets.includes(offset)
    ? offsets.filter((o) => o !== offset)
    : [...offsets, offset].sort((a, b) => a - b);
}

/** Whole years from `start`, and the days since the last of those anniversaries. */
export function yearsAndDays(start: string, today: string): { years: number; days: number } {
  if (today <= start) return { years: 0, days: 0 };
  const startYear = parts(start)[0];
  let years = parts(today)[0] - startYear;
  if (inYear(start, startYear + years) > today) years -= 1;
  const last = years === 0 ? start : inYear(start, startYear + years);
  return { years, days: daysBetween(last, today) };
}
