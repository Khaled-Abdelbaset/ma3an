import { t } from '@/i18n';
import { formatClockTime } from '@/lib/date';
import { formatNumber } from '@/lib/format';

import type { CheckinRow, HabitRow, MemberRow } from './types';

export type PersonNames = {
  /** `profiles.name` by user id. */
  profiles: Record<string, string>;
  /** MY private nicknames by target user id (RLS returns only rows I own). */
  nicknames: Record<string, string>;
  /** A link the Avatar can draw, by user id (only people who have a photo). */
  avatars?: Record<string, string>;
};

/** My nickname for them if I set one, else their own name (F21: nicknames are private). */
export function displayName(userId: string, names: PersonNames): string {
  const nickname = names.nicknames[userId]?.trim();
  if (nickname) return nickname;
  const name = names.profiles[userId]?.trim();
  return name || t('common.member');
}

/** The names with my nickname for one person set, or cleared when `nickname` is blank (F21). */
export function withNickname(
  names: PersonNames,
  userId: string,
  nickname: string | null,
): PersonNames {
  const nicknames = { ...names.nicknames };
  if (nickname?.trim()) nicknames[userId] = nickname.trim();
  else delete nicknames[userId];
  return { ...names, nicknames };
}

/** "7:40 ص" or "7:40 AM", from a timestamp, in the phone's local time. */
export function formatFinishTime(iso: string): string {
  return formatClockTime(iso);
}

export type MemberStatus = {
  userId: string;
  count: number;
  finished: boolean;
  /** Timestamp the member reached the target, null when not finished. */
  completedAt: string | null;
};

/** Every member's own state for a habit today, me first, then finished members by time. */
export function memberStatuses(
  habitId: string,
  members: Pick<MemberRow, 'user_id'>[],
  checkins: CheckinRow[],
  myId: string | undefined,
): MemberStatus[] {
  const rows = members.map((m): MemberStatus => {
    const row = checkins.find((c) => c.habit_id === habitId && c.user_id === m.user_id);
    return {
      userId: m.user_id,
      count: row?.count ?? 0,
      finished: row?.completed_at != null,
      completedAt: row?.completed_at ?? null,
    };
  });
  const rank = (s: MemberStatus) => (s.userId === myId ? 0 : s.finished ? 1 : 2);
  return rows.sort((a, b) => {
    const r = rank(a) - rank(b);
    if (r !== 0) return r;
    if (a.completedAt && b.completedAt) return a.completedAt.localeCompare(b.completedAt);
    return 0;
  });
}

/** One line for a member under a habit, e.g. "خلّصها ٧:٤٠ ص" or "٣٠ / ١٠٠". */
export function statusText(status: MemberStatus, habit: Pick<HabitRow, 'kind' | 'target'>): string {
  if (status.finished && status.completedAt)
    return t('habitCard.finishedAt', { time: formatFinishTime(status.completedAt) });
  if (habit.kind === 'counter' && status.count > 0) {
    return `${formatNumber(status.count)} / ${formatNumber(habit.target)}`;
  }
  return t('habitCard.notStarted');
}
