import {
  isCategoryEnabled,
  liveChannels,
  type CategoryId,
  type PrefRow,
  type QuietHours,
} from './channels';

/** The categories a person can switch today: the live channels (planned ones have no push yet). */
export function settingsCategories(): CategoryId[] {
  return [...new Set(liveChannels().map((channel) => channel.category))];
}

/**
 * The switches of one space's screen, which belongs to Tasks: Room messages and moods have none
 * there (MA3-322). "ping" stays for the habit reminders; the general screen keeps every category.
 */
export function spaceCategories(): CategoryId[] {
  return settingsCategories().filter((category) => category !== 'message' && category !== 'mood');
}

/**
 * The stored rows after one switch changed. `enabled` null removes the row, so the scope goes
 * back to following the broader setting (the space follows "all spaces", which follows "on").
 */
export function withPreference(
  rows: readonly PrefRow[],
  category: CategoryId,
  spaceId: string | null,
  enabled: boolean | null,
): PrefRow[] {
  const rest = rows.filter((row) => !(row.category === category && row.space_id === spaceId));
  return enabled === null ? rest : [...rest, { category, space_id: spaceId, enabled }];
}

/** How many categories of this space have their own switch instead of following the general one. */
export function spaceOverrideCount(rows: readonly PrefRow[], spaceId: string): number {
  return rows.filter((row) => row.space_id === spaceId).length;
}

export type ClockTime = { hour: number; minute: number };

export function minuteToTime(minute: number): ClockTime {
  const clamped = Math.min(Math.max(Math.trunc(minute), 0), 1439);
  return { hour: Math.floor(clamped / 60), minute: clamped % 60 };
}

export function timeToMinute(time: ClockTime): number {
  return time.hour * 60 + time.minute;
}

export const DEFAULT_QUIET: Omit<QuietHours, 'timezone'> = {
  enabled: false,
  start_minute: 1320,
  end_minute: 420,
};

/** The phone's IANA zone (Africa/Cairo), which the server needs to know when it is quiet here. */
export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/** True when start and end are equal: such a window is empty, so the screen warns about it. */
export function isEmptyWindow(quiet: Pick<QuietHours, 'start_minute' | 'end_minute'>): boolean {
  return quiet.start_minute === quiet.end_minute;
}

/**
 * The habits whose reminders may fire: those in a space where the "reminders" category is on.
 * A muted space keeps its habits and check-ins; only its reminders stay silent on this phone.
 */
export function remindableHabits<T extends { spaceId: string }>(
  habits: readonly T[],
  rows: readonly PrefRow[],
): T[] {
  return habits.filter((habit) => isCategoryEnabled(rows, 'reminders', habit.spaceId));
}
