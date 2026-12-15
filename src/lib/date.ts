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
