import type { BackupFrequency } from './settings';

const DAY = 24 * 60 * 60 * 1000;
const PERIOD: Record<Exclude<BackupFrequency, 'off'>, number> = {
  daily: DAY,
  weekly: 7 * DAY,
  monthly: 30 * DAY,
};

const age = (lastAt: string | null, now: number) =>
  lastAt ? now - Date.parse(lastAt) : Number.POSITIVE_INFINITY;

/** Is an automatic backup due? */
export function isDue(frequency: BackupFrequency, lastAt: string | null, now: number): boolean {
  return frequency !== 'off' && age(lastAt, now) >= PERIOD[frequency];
}

/** Two periods were missed: the screen warns. */
export function isOverdue(frequency: BackupFrequency, lastAt: string, now: number): boolean {
  return frequency !== 'off' && age(lastAt, now) >= 2 * PERIOD[frequency];
}
