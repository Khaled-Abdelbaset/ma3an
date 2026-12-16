import { getLanguage, t } from '@/i18n';

export const PROFILE_NAME_MAX = 60;
export const NICKNAME_MAX = 40;

export type Contact = {
  userId: string;
  /** The person's own name from their profile. */
  name: string;
  /** MY private nickname for them, or null. */
  nickname: string | null;
};

/** Own display name: required, at most 60 characters (the `profiles.name` check). */
export function validateProfileName(input: string): string | undefined {
  const trimmed = input.trim();
  if (trimmed.length === 0) return t('auth.val.name');
  if (trimmed.length > PROFILE_NAME_MAX) return t('profile.nameTooLong', { max: PROFILE_NAME_MAX });
  return undefined;
}

/** A nickname may be empty (that clears it); otherwise at most 40 characters. */
export function validateNickname(input: string): string | undefined {
  if (input.trim().length > NICKNAME_MAX)
    return t('profile.nickname.tooLong', { max: NICKNAME_MAX });
  return undefined;
}

/** Name shown in the greeting: the profile row first, then Google/sign-up metadata. */
export function greetingName(
  profileName: string | null | undefined,
  metadataName: string | null | undefined,
): string | undefined {
  return profileName?.trim() || metadataName?.trim() || undefined;
}

/** Everyone who shares a space with me (not me), nickname-first order is applied by the UI. */
export function buildContacts(
  myId: string,
  memberIds: string[],
  names: Record<string, string>,
  nicknames: Record<string, string>,
): Contact[] {
  const unique = [...new Set(memberIds)].filter((id) => id !== myId);
  return unique
    .map((userId) => ({
      userId,
      name: names[userId]?.trim() || t('common.member'),
      nickname: nicknames[userId]?.trim() || null,
    }))
    .sort((a, b) => (a.nickname ?? a.name).localeCompare(b.nickname ?? b.name, getLanguage()));
}

export function profileErrorMessage(error: { message?: string } | null | undefined): string {
  const message = error?.message ?? '';
  if (/violates check constraint|too long/i.test(message)) return t('profile.err.tooLong');
  if (/row-level security|permission denied/i.test(message)) {
    return t('profile.err.notShared');
  }
  if (/network|fetch|timeout/i.test(message)) return t('profile.err.network');
  return t('profile.err.generic');
}

/** True when what is typed differs from what is saved, ignoring surrounding spaces. */
export function isTextChanged(draft: string, saved: string | null | undefined): boolean {
  return draft.trim() !== (saved ?? '').trim();
}

export const AVATAR_BUCKET = 'avatars';

export type AvatarSource =
  | { kind: 'none' }
  | { kind: 'url'; url: string }
  | { kind: 'path'; path: string };

/**
 * `profiles.avatar_url` is either the Google photo link (copied at first sign-in) or a path in the
 * private `avatars` bucket (a photo chosen in the app). Paths need a signed link to be shown.
 */
export function avatarSource(avatarUrl: string | null | undefined): AvatarSource {
  const value = avatarUrl?.trim();
  if (!value) return { kind: 'none' };
  if (/^https?:\/\//i.test(value)) return { kind: 'url', url: value };
  return { kind: 'path', path: value };
}

/** A new file name each time, so the signed link and caches never show the old photo. */
export function avatarPath(userId: string, now: number): string {
  return `${userId}/${now}.jpg`;
}
