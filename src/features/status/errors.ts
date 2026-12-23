import { t } from '@/i18n';

/** A short message for a failed status call. The database answers with plain codes. */
export function statusErrorMessage(error: { message?: string } | null | undefined): string {
  const message = error?.message ?? '';
  if (/mood_sharing_off/.test(message)) return t('mood.err.sharingOff');
  if (/rate_limited/.test(message)) return t('mood.err.rateLimited');
  if (/no_partner/.test(message)) return t('room.err.noPartner');
  if (/not_member|not_couple/.test(message)) return t('room.err.notMember');
  if (/network|fetch|timeout/i.test(message)) return t('room.err.network');
  return t('mood.err.generic');
}
