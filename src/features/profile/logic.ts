import { t } from '@/i18n';

export const PROFILE_NAME_MAX = 60;
export const NICKNAME_MAX = 40;

/** Own display name: required, at most 60 characters (the `profiles.name` check). */
export function validateProfileName(input: string): string | undefined {
  const trimmed = input.trim();
  if (trimmed.length === 0) return t('auth.val.name');
  if (trimmed.length > PROFILE_NAME_MAX) return t('profile.nameTooLong', { max: PROFILE_NAME_MAX });
  return undefined;
}

/** Key of MY nickname for a person in one space (a person can have one per space). */
export function nicknameKey(spaceId: string, userId: string): string {
  return `${spaceId}:${userId}`;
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

/**
 * A short Arabic/English message for a failed profile or nickname call.
 * Only a row-level-security violation means "that person is not in this space" (a real rule,
 * MA3-24). A plain "permission denied" is a server setup problem (QA #29 was one), so it must
 * not be blamed on the user: it falls through to the generic message.
 */
export function profileErrorMessage(error: { message?: string } | null | undefined): string {
  const message = error?.message ?? '';
  if (/violates check constraint|too long/i.test(message)) return t('profile.err.tooLong');
  if (/row-level security/i.test(message)) return t('nicknames.err.notInSpace');
  if (/network|fetch|timeout/i.test(message)) return t('profile.err.network');
  return t('profile.err.generic');
}

/** True when what is typed differs from what is saved, ignoring surrounding spaces. */
export function isTextChanged(draft: string, saved: string | null | undefined): boolean {
  return draft.trim() !== (saved ?? '').trim();
}

export const AVATAR_BUCKET = 'avatars';

export type AvatarSource =
  { kind: 'none' } | { kind: 'url'; url: string } | { kind: 'path'; path: string };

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
