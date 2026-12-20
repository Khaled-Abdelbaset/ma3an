/**
 * The string stored next to the disk copy. A different app version (the shape of cached data may
 * have changed) or a different account makes the stored copy be thrown away instead of read.
 */
export function cacheBuster(appVersion: string, userId: string | null): string {
  return `${appVersion}:${userId ?? 'anon'}`;
}
