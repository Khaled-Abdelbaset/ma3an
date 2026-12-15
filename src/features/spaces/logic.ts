import { habitCountsOn } from '@/features/habits/schedule';

import type { SpaceType } from './types';

export const SPACE_TYPES: SpaceType[] = ['personal', 'couple', 'group'];

/** Mirrors `spaces.max_members` in the database (the server enforces it; this is for display). */
export const GROUP_LIMIT = 10;

export const NAME_MAX_LENGTH = 60;
export const CODE_LENGTH = 6;

export const SPACE_TYPE_INFO: Record<
  SpaceType,
  { label: string; description: string; maxMembers: number }
> = {
  personal: { label: 'شخصية', description: 'لك وحدك', maxMembers: 1 },
  couple: { label: 'ثنائية', description: 'أنت وشريكك فقط', maxMembers: 2 },
  group: { label: 'مجموعة', description: `حتى ${GROUP_LIMIT} أشخاص`, maxMembers: GROUP_LIMIT },
};

export function isSpaceType(value: string): value is SpaceType {
  return (SPACE_TYPES as string[]).includes(value);
}

/** Returns an Arabic error for an invalid space name, or undefined when it is fine. */
export function validateSpaceName(name: string): string | undefined {
  const trimmed = name.trim();
  if (trimmed.length === 0) return 'اكتب اسمًا للمساحة';
  if (trimmed.length > NAME_MAX_LENGTH) return 'الاسم طويل، الحد الأقصى ٦٠ حرفًا';
  return undefined;
}

/** Codes are case-insensitive and may be pasted with spaces or dashes ("ab3-k9z"). */
export function normalizeInviteCode(input: string): string {
  return input.replace(/[\s-]+/g, '').toUpperCase();
}

export function validateInviteCode(input: string): string | undefined {
  const code = normalizeInviteCode(input);
  if (code.length === 0) return 'اكتب كود الدعوة';
  if (!/^[A-Z0-9]{6}$/.test(code)) return 'الكود يتكون من ٦ أحرف أو أرقام';
  return undefined;
}

/** Shown as "ABC 123" so it is easy to read aloud; the stored code has no space. */
export function formatInviteCode(code: string): string {
  return `${code.slice(0, 3)} ${code.slice(3)}`;
}

export function shareMessage(code: string, title: string): string {
  return `انضم إلى «${title}» على تطبيق معًا.\nكود الدعوة: ${code}`;
}

/** Spaces that others can join (the owner creates or renews a code for these). */
export function isInvitable(type: SpaceType): boolean {
  return type !== 'personal';
}

/** The space still has room, so the invite card is worth showing. */
export function hasMissingMembers(memberCount: number, maxMembers: number): boolean {
  return memberCount < maxMembers;
}

/** "٢ من ١٠ أعضاء" style text, using Arabic digits. */
export function memberCountLabel(memberCount: number, maxMembers: number): string {
  const n = (value: number) => value.toLocaleString('ar-EG');
  if (maxMembers === 1) return 'عضو واحد';
  return `${n(memberCount)} من ${n(maxMembers)} أعضاء`;
}

type CheckinLike = { habit_id: string; user_id: string; completed_at: string | null };
type HabitLike = { id: string; created_at: string };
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
  const counted = habits.filter((h) => habitCountsOn(h.created_at, day));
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

/** Maps a database error message from the space functions to Arabic text. */
export function spaceErrorMessage(error: { message?: string } | null | undefined): string {
  const message = error?.message ?? '';
  const known: Record<string, string> = {
    invalid_name: 'اكتب اسمًا صحيحًا للمساحة',
    invalid_type: 'نوع المساحة غير صحيح',
    invalid_code: 'الكود غير صحيح، تأكد منه وحاول مرة أخرى',
    personal_space: 'لا يمكن الانضمام إلى مساحة شخصية',
    already_member: 'أنت عضو في هذه المساحة بالفعل',
    space_full: 'هذه المساحة ممتلئة',
    not_owner: 'صاحب المساحة فقط يمكنه فعل ذلك',
    not_member: 'لست عضوًا في هذه المساحة',
    cannot_remove_self: 'لا يمكنك إزالة نفسك، اخرج من المساحة بدلًا من ذلك',
    not_authenticated: 'سجّل الدخول أولًا',
  };
  for (const key of Object.keys(known)) {
    if (message.includes(key)) return known[key];
  }
  const lower = message.toLowerCase();
  if (lower.includes('network') || lower.includes('fetch')) {
    return 'تعذّر الاتصال بالإنترنت، تحقق من الشبكة وحاول مرة أخرى';
  }
  return 'حدث خطأ غير متوقع، حاول مرة أخرى';
}

export type MemberEntry = { userId: string; role: string; joinedAt: string };

/** Owner first, then by who joined first (the same order the database uses to pick a new owner). */
export function sortMembers<T extends MemberEntry>(members: T[]): T[] {
  return [...members].sort((a, b) => {
    if ((a.role === 'owner') !== (b.role === 'owner')) return a.role === 'owner' ? -1 : 1;
    return a.joinedAt.localeCompare(b.joinedAt) || a.userId.localeCompare(b.userId);
  });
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
  if (memberCount <= 1) return 'ستُحذف المساحة بكل عاداتها لأنك آخر عضو فيها.';
  if (isOwner) return 'ستنتقل ملكية المساحة إلى أقدم عضو انضمامًا.';
  return 'لن تتمكن من رؤية المساحة بعد الآن إلا بكود دعوة جديد.';
}
