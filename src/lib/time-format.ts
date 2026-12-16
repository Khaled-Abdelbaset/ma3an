/**
 * 12-hour or 24-hour clock. The phone decides unless the person picked one in the app (the app
 * choice is the override). Pure state and rules only: storage and React live in
 * `features/reminders/time-format-store.ts` and `hooks/use-time-format.ts`.
 */

export const TIME_FORMAT_PREFERENCES = ['system', '12h', '24h'] as const;
export type TimeFormatPreference = (typeof TIME_FORMAT_PREFERENCES)[number];
export type ClockFormat = '12h' | '24h';

export const DEFAULT_TIME_FORMAT: TimeFormatPreference = 'system';
export const TIME_FORMAT_STORAGE_KEY = 'ma3an.timeFormat';

export function parseTimeFormat(value: unknown): TimeFormatPreference {
  return typeof value === 'string' && (TIME_FORMAT_PREFERENCES as readonly string[]).includes(value)
    ? (value as TimeFormatPreference)
    : DEFAULT_TIME_FORMAT;
}

/** Whether the phone's own clock is 24-hour, read from `Intl` (built into Hermes). */
export function phoneUses24h(): boolean {
  try {
    const options = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions();
    if (options.hourCycle) return options.hourCycle === 'h23' || options.hourCycle === 'h24';
    if (typeof options.hour12 === 'boolean') return !options.hour12;
  } catch {
    // Intl missing or throwing: fall through to 12-hour.
  }
  return false;
}

/** The clock to draw: the app choice, else the phone's. */
export function resolveClock(preference: TimeFormatPreference, phone24: boolean): ClockFormat {
  if (preference === '12h' || preference === '24h') return preference;
  return phone24 ? '24h' : '12h';
}

let current: TimeFormatPreference = DEFAULT_TIME_FORMAT;
const listeners = new Set<() => void>();

export function getTimeFormatPreference(): TimeFormatPreference {
  return current;
}

export function setTimeFormatPreference(next: TimeFormatPreference): void {
  if (next === current) return;
  current = next;
  for (const listener of listeners) listener();
}

export function subscribeTimeFormat(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The clock in use right now. */
export function currentClock(): ClockFormat {
  return resolveClock(current, phoneUses24h());
}
