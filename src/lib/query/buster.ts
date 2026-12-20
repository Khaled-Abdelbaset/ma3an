/**
 * Bump this whenever the data shape of a **persisted** query changes (a field added, renamed or
 * removed in what an `api.ts` function returns for a kind in `PERSISTED_KINDS`). Dev builds keep
 * the same app version while the JavaScript changes, so the app version alone cannot tell an old
 * disk copy from a compatible one. See CODING_GUIDE.md "Hooks and the data cache".
 */
export const CACHE_SCHEMA_VERSION = 1;

/**
 * The string stored next to the disk copy. A different schema, app version or account makes the
 * stored copy be thrown away instead of read.
 */
export function cacheBuster(
  appVersion: string,
  userId: string | null,
  schemaVersion: number = CACHE_SCHEMA_VERSION,
): string {
  return `v${schemaVersion}:${appVersion}:${userId ?? 'anon'}`;
}
