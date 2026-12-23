import type { PingKind } from '@/features/notifications/channels';

/** What the partners of a couple send each other, in the order of the sheet. */
export const PARTNER_PINGS = ['thinking', 'nudge_soft', 'nudge_long'] as const;
export type PartnerPing = (typeof PARTNER_PINGS)[number];

export function isPartnerPing(value: unknown): value is PartnerPing {
  return (PARTNER_PINGS as readonly unknown[]).includes(value);
}

/** The text key for a refused ping. The database answers with plain codes. */
export function pingErrorKey(message: string | undefined) {
  const code = message ?? '';
  if (/rate_limited/.test(code)) return 'ping.err.rateLimited' as const;
  if (/reminder_limit/.test(code)) return 'ping.err.reminderLimit' as const;
  if (/no_partner|no_target/.test(code)) return 'room.err.noPartner' as const;
  if (/not_member|not_couple|not_shared/.test(code)) return 'room.err.notMember' as const;
  if (/network|fetch|timeout/i.test(code)) return 'room.err.network' as const;
  return 'ping.err.generic' as const;
}

/**
 * Does this member still have a habit to do today? Only then is a reminder offered (P3: "nudge
 * someone who hasn't finished"). `dueHabitIds` are the habits that repeat today.
 */
export function hasUnfinished(
  memberId: string,
  dueHabitIds: readonly string[],
  checkins: readonly { habit_id: string; user_id: string; completed_at: string | null }[],
): boolean {
  const done = new Set(
    checkins
      .filter((c) => c.user_id === memberId && c.completed_at !== null)
      .map((c) => c.habit_id),
  );
  return dueHabitIds.some((id) => !done.has(id));
}

/** One ping of this kind to this person in this space, however often the button is tapped. */
export function pingAttemptKey(spaceId: string, kind: PingKind, target?: string): string {
  return `${spaceId}:${kind}:${target ?? ''}`;
}
