import { habitCountsOn, habitCountsToday, type ScheduleLike } from '@/features/habits/schedule';
import { t, type MessageKey } from '@/i18n';

import type { SpaceType } from './types';

export const SPACE_TYPES: SpaceType[] = ['personal', 'couple', 'group'];

/** Mirrors `spaces.max_members` in the database (the server enforces it; this is for display). */
export const GROUP_LIMIT = 10;

export const NAME_MAX_LENGTH = 60;
export const CODE_LENGTH = 6;

export const SPACE_TYPE_INFO: Record<SpaceType, { maxMembers: number }> = {
  personal: { maxMembers: 1 },
  couple: { maxMembers: 2 },
  group: { maxMembers: GROUP_LIMIT },
};

/** The name of a space type in the app language ("Personal", "شخصية"). */
export function spaceTypeLabel(type: SpaceType): string {
  return t(`space.type.${type}` as MessageKey);
}

/** One line under the type name when picking a type. */
export function spaceTypeDescription(type: SpaceType): string {
  return t(`space.type.${type}.desc` as MessageKey, { count: GROUP_LIMIT });
}

export function isSpaceType(value: string): value is SpaceType {
  return (SPACE_TYPES as string[]).includes(value);
}

/** Returns an error for an invalid space name, or undefined when it is fine. */
export function validateSpaceName(name: string): string | undefined {
  const trimmed = name.trim();
  if (trimmed.length === 0) return t('space.val.nameRequired');
  if (trimmed.length > NAME_MAX_LENGTH) return t('space.val.nameTooLong', { max: NAME_MAX_LENGTH });
  return undefined;
}

/** Codes are case-insensitive and may be pasted with spaces or dashes ("ab3-k9z"). */
export function normalizeInviteCode(input: string): string {
  return input.replace(/[\s-]+/g, '').toUpperCase();
}

export function validateInviteCode(input: string): string | undefined {
  const code = normalizeInviteCode(input);
  if (code.length === 0) return t('space.val.codeRequired');
  if (!new RegExp(`^[A-Z0-9]{${CODE_LENGTH}}$`).test(code)) {
    return t('space.val.codeFormat', { length: CODE_LENGTH });
  }
  return undefined;
}

/** Shown as "ABC 123" so it is easy to read aloud; the stored code has no space. */
export function formatInviteCode(code: string): string {
  return `${code.slice(0, 3)} ${code.slice(3)}`;
}

export function shareMessage(code: string, title: string): string {
  return t('space.share.message', { title, code });
}

/** Spaces that others can join (the owner creates or renews a code for these). */
export function isInvitable(type: SpaceType): boolean {
  return type !== 'personal';
}

/** The space still has room, so the invite card is worth showing. */
export function hasMissingMembers(memberCount: number, maxMembers: number): boolean {
  return memberCount < maxMembers;
}

/** "٢ من ١٠ أعضاء" or "2 of 10 members", with digits in the app language. */
export function memberCountLabel(memberCount: number, maxMembers: number): string {
  if (maxMembers === 1) return t('space.members.one');
  return t('space.members.count', { count: memberCount, max: maxMembers });
}

type CheckinLike = { habit_id: string; user_id: string; completed_at: string | null };
type HabitLike = { id: string; created_at: string } & ScheduleLike;
type MemberLike = { user_id: string; joined_at: string };

/**
 * "Done together" is derived, never stored: a habit counts as done on `day` only when every
 * member has finished it (their own row has `completed_at`).
 *
 * Mid-day rule (F8, REQUIREMENTS): a habit added today, or a member who joined today, counts
 * only from the next day. Such habits are left out of the total and such members out of the
 * "everyone" set, so adding a habit or a member never breaks a day that was already done.
 */
export function computeProgress(
  habits: HabitLike[],
  members: MemberLike[],
  todaysCheckins: CheckinLike[],
  day: string,
): { done: number; total: number } {
  const counted = habits.filter((h) => habitCountsToday(h, day));
  const memberIds = members.filter((m) => habitCountsOn(m.joined_at, day)).map((m) => m.user_id);
  if (memberIds.length === 0) return { done: 0, total: counted.length };
  const finished = new Set(
    todaysCheckins.filter((c) => c.completed_at !== null).map((c) => `${c.habit_id}:${c.user_id}`),
  );
  const done = counted.filter((habit) =>
    memberIds.every((member) => finished.has(`${habit.id}:${member}`)),
  ).length;
  return { done, total: counted.length };
}

/** How many of today's counted habits `userId` finished on their own (not "together"). */
export function memberDoneToday(
  habits: HabitLike[],
  userId: string,
  todaysCheckins: CheckinLike[],
  day: string,
): number {
  const finished = new Set(
    todaysCheckins
      .filter((c) => c.user_id === userId && c.completed_at !== null)
      .map((c) => c.habit_id),
  );
  return habits.filter((h) => habitCountsToday(h, day) && finished.has(h.id)).length;
}

/** Maps a database error message from the space functions to text in the app language. */
export function spaceErrorMessage(error: { message?: string } | null | undefined): string {
  const message = error?.message ?? '';
  const known: Record<string, string> = {
    invalid_name: t('space.err.invalidName'),
    invalid_type: t('space.err.invalidType'),
    invalid_code: t('space.err.invalidCode'),
    personal_space: t('space.err.personalSpace'),
    already_member: t('space.err.alreadyMember'),
    space_full: t('space.err.full'),
    not_owner: t('space.err.notOwner'),
    not_member: t('error.notMember'),
    cannot_remove_self: t('space.err.cannotRemoveSelf'),
    not_authenticated: t('error.signInFirst'),
  };
  for (const key of Object.keys(known)) {
    if (message.includes(key)) return known[key];
  }
  const lower = message.toLowerCase();
  if (lower.includes('network') || lower.includes('fetch')) {
    return t('error.network');
  }
  return t('error.generic');
}

export type MemberEntry = { userId: string; role: string; joinedAt: string };

/** Owner first, then by who joined first (the same order the database uses to pick a new owner). */
export function sortMembers<T extends MemberEntry>(members: T[]): T[] {
  return [...members].sort((a, b) => {
    if ((a.role === 'owner') !== (b.role === 'owner')) return a.role === 'owner' ? -1 : 1;
    return a.joinedAt.localeCompare(b.joinedAt) || a.userId.localeCompare(b.userId);
  });
}

/** Only the owner deletes the whole space (F16). */
export function canDeleteSpace(isOwner: boolean): boolean {
  return isOwner;
}

/** Only the owner removes, and never themself (they leave instead). */
export function canRemoveMember(
  isOwner: boolean,
  myId: string | undefined,
  target: string,
): boolean {
  return isOwner && myId !== undefined && myId !== target;
}

/** Text of the confirmation before leaving; says what happens to the space. */
export function leaveWarning(isOwner: boolean, memberCount: number): string {
  if (memberCount <= 1) return t('settings.leave.last');
  if (isOwner) return t('settings.leave.owner');
  return t('settings.leave.member');
}
