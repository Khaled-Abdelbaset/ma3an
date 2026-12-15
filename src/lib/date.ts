import { t } from '@/i18n/core';

import { formatNumber } from './format';

/**
 * A day in Ma3an is the phone's local calendar day, stored as `YYYY-MM-DD`
 * (see CLAUDE.md). Never use `toISOString()` for this: it converts to UTC and
 * returns the wrong day for part of every day in time zones like Cairo (UTC+2/+3).
 */
export function toLocalDateString(date: Date = new Date()): string {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Time of day like "7:40 ص" in Arabic or "7:40 AM" in English, from a timestamp, in the
 * phone's local time. Built by hand so it never depends on the engine's Intl locale data.
 */
export function formatClockTime(iso: string | Date): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  const mm = `${formatNumber(Math.floor(minutes / 10))}${formatNumber(minutes % 10)}`;
  return `${formatNumber(hour12)}:${mm} ${t(hours < 12 ? 'time.am' : 'time.pm')}`;
}
