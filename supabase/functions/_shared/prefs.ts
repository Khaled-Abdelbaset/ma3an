// Pure rules for notification preferences (MA3-168, MA3-38). Shared by the app (to show what is
// on) and by the Edge Functions (to decide whether to send). No imports (Deno needs file
// extensions on them and Jest does not), so categories are plain strings here.

/** One stored switch: `spaceId` null is "all my spaces", a space id is that space only. */
export type PrefRow = { category: string; space_id: string | null; enabled: boolean };

/**
 * Is a push of `category` allowed for this person in this space? The most specific row wins:
 * the space's own switch, else the "all spaces" switch, else on (the default).
 */
export function isCategoryEnabled(
  rows: readonly PrefRow[],
  category: string,
  spaceId: string | null,
): boolean {
  const mine = rows.filter((row) => row.category === category);
  const forSpace = spaceId ? mine.find((row) => row.space_id === spaceId) : undefined;
  if (forSpace) return forSpace.enabled;
  const everywhere = mine.find((row) => row.space_id === null);
  return everywhere ? everywhere.enabled : true;
}

/** Quiet hours as stored: minutes after local midnight, in the person's own time zone. */
export type QuietHours = {
  enabled: boolean;
  start_minute: number;
  end_minute: number;
  timezone: string;
};

export const MINUTES_IN_DAY = 1440;

/** True when `minute` is inside [start, end); the window may cross midnight (22:00 to 07:00). */
export function isMinuteQuiet(minute: number, start: number, end: number): boolean {
  if (start === end) return false;
  return start < end ? minute >= start && minute < end : minute >= start || minute < end;
}

/** The minute of the day (0..1439) at `now` in a time zone, or null for an unknown zone. */
export function minuteOfDayIn(timezone: string, now: Date): number | null {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
    const hour = Number(parts.find((p) => p.type === 'hour')?.value);
    const minute = Number(parts.find((p) => p.type === 'minute')?.value);
    return Number.isFinite(hour) && Number.isFinite(minute) ? hour * 60 + minute : null;
  } catch {
    return null;
  }
}

/** Is it quiet for this person right now? No setting, or an unknown zone, means not quiet. */
export function isQuietNow(quiet: QuietHours | null | undefined, now: Date): boolean {
  if (!quiet || !quiet.enabled) return false;
  const minute = minuteOfDayIn(quiet.timezone, now);
  return minute === null ? false : isMinuteQuiet(minute, quiet.start_minute, quiet.end_minute);
}

export type SendDecision = 'send' | 'category_off' | 'quiet_hours';

/** The single check every push goes through. */
export function decidePush(input: {
  prefs: readonly PrefRow[];
  quiet: QuietHours | null | undefined;
  category: string;
  spaceId: string | null;
  now: Date;
}): SendDecision {
  if (!isCategoryEnabled(input.prefs, input.category, input.spaceId)) return 'category_off';
  if (isQuietNow(input.quiet, input.now)) return 'quiet_hours';
  return 'send';
}
