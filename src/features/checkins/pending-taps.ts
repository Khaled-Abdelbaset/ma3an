/**
 * Taps not yet answered by the server, per habit. While any is pending, a Realtime echo of my
 * own row would flicker the optimistic count, so the cache bridge skips it (the server's answer
 * to my last tap is written instead).
 */
const pending = new Map<string, number>();

export function tapStarted(habitId: string) {
  pending.set(habitId, (pending.get(habitId) ?? 0) + 1);
}

/** Returns how many taps on this habit are still waiting after this one was answered. */
export function tapFinished(habitId: string): number {
  const left = (pending.get(habitId) ?? 1) - 1;
  if (left <= 0) pending.delete(habitId);
  else pending.set(habitId, left);
  return Math.max(left, 0);
}

export function hasPendingTap(habitId: string): boolean {
  return (pending.get(habitId) ?? 0) > 0;
}

export function resetPendingTapsForTests() {
  pending.clear();
}
