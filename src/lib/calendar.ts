/**
 * Pure rules of our own date and time picker (V6-4). Days are the phone's local calendar day as
 * `YYYY-MM-DD`, so two of them compare as text. No `Date` time zone is involved: the arithmetic
 * runs in UTC only to count days.
 */

/** Weeks start on Saturday, as the Egyptian week runs. 0 = Sunday, as `Date.getDay`. */
export const WEEK_START = 6;

export const WEEK_DAYS: readonly number[] = Array.from({ length: 7 }, (_, i) => {
  return (WEEK_START + i) % 7;
});

export type Month = { year: number; month: number };

const two = (n: number) => String(n).padStart(2, '0');

export const toDay = (year: number, month: number, date: number) =>
  `${String(year).padStart(4, '0')}-${two(month)}-${two(date)}`;

export function monthOf(day: string): Month {
  const [year, month] = day.split('-').map(Number);
  return { year, month };
}

export const daysInMonth = ({ year, month }: Month) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

/**
 * The month as six weeks of cells, null where no day of this month falls. Always 42 long, so the
 * sheet keeps one height while the months are flipped.
 */
export function monthCells(shown: Month): (number | null)[] {
  const first = new Date(Date.UTC(shown.year, shown.month - 1, 1)).getUTCDay();
  const lead = (first - WEEK_START + 7) % 7;
  const length = daysInMonth(shown);
  return Array.from({ length: 42 }, (_, i) => {
    const date = i - lead + 1;
    return date >= 1 && date <= length ? date : null;
  });
}

export function clampDay(day: string, min: string, max: string): string {
  return day < min ? min : day > max ? max : day;
}

/** Keeps a month between the months of the first and the last allowed day. */
export function clampMonth(shown: Month, min: string, max: string): Month {
  const key = ({ year, month }: Month) => year * 12 + month - 1;
  const value = Math.min(Math.max(key(shown), key(monthOf(min))), key(monthOf(max)));
  return { year: Math.floor(value / 12), month: (value % 12) + 1 };
}

/** The month `by` months away, not past the allowed days. */
export function shiftMonth(shown: Month, by: number, min: string, max: string): Month {
  const value = shown.year * 12 + shown.month - 1 + by;
  return clampMonth({ year: Math.floor(value / 12), month: (value % 12) + 1 }, min, max);
}

export function yearsBetween(min: string, max: string): number[] {
  const first = monthOf(min).year;
  return Array.from({ length: monthOf(max).year - first + 1 }, (_, i) => first + i);
}

/** Finger travel that counts as turning the page. */
export const SWIPE = 48;

/**
 * Which way a sideways swipe turns: 1 next month, -1 previous, 0 not a swipe. The page follows
 * the reading direction, so in Arabic the next month is pulled in from the left.
 */
export function swipeStep(dx: number, dy: number, rtl: boolean): -1 | 0 | 1 {
  if (Math.abs(dx) < SWIPE || Math.abs(dx) < Math.abs(dy)) return 0;
  return dx < 0 === !rtl ? 1 : -1;
}

/** Which row a wheel scrolled to `offset` has in its middle. */
export function wheelIndex(offset: number, rowHeight: number, count: number): number {
  return Math.min(count - 1, Math.max(0, Math.round(offset / rowHeight)));
}
