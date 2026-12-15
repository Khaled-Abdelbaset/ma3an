import { toLocalDateString } from '@/lib/date';

/**
 * Mid-day rule (MA3-16): a habit added today counts toward "done together" and the streak
 * from the next day. Returns the first local day (`YYYY-MM-DD`) on which it counts.
 * `createdAt` is the habit's `created_at` timestamp; the day is the phone's local day.
 */
export function habitCountsFrom(createdAt: string | Date): string {
  const created = typeof createdAt === 'string' ? new Date(createdAt) : createdAt;
  const next = new Date(created.getFullYear(), created.getMonth(), created.getDate() + 1);
  return toLocalDateString(next);
}

export function habitCountsOn(createdAt: string | Date, day: string): boolean {
  return day >= habitCountsFrom(createdAt);
}
