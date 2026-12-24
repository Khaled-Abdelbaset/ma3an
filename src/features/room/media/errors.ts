import { t } from '@/i18n';

/** A short message for a failed media call. The database answers with plain codes. */
export function mediaErrorMessage(error: { message?: string } | null | undefined): string {
  const message = error?.message ?? '';
  // The upload policy refuses a full Room with a row-level security message.
  if (/storage_full|row-level security/.test(message)) return t('media.err.full');
  if (/too_large|maximum allowed size/.test(message)) return t('media.err.tooLarge');
  if (/sound_gone/.test(message)) return t('media.sound.gone');
  if (/rate_limited/.test(message)) return t('room.err.rateLimited');
  if (/no_partner/.test(message)) return t('room.err.noPartner');
  if (/not_member|not_couple/.test(message)) return t('room.err.notMember');
  if (/network|fetch|timeout/i.test(message)) return t('room.err.network');
  return t('media.err.generic');
}
