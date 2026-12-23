import { t, type MessageKey } from '@/i18n';

/**
 * A short message for a failed Room call. The database answers with plain codes. `fallback` is
 * what to say for anything else: the default is about sending.
 */
export function roomErrorMessage(
  error: { message?: string } | null | undefined,
  fallback: MessageKey = 'room.err.generic',
): string {
  const message = error?.message ?? '';
  if (/too_late/.test(message)) return t('room.err.tooLate');
  if (/rate_limited/.test(message)) return t('room.err.rateLimited');
  if (/invalid_sticker/.test(message)) return t('sticker.err.gone');
  if (/no_partner/.test(message)) return t('room.err.noPartner');
  if (/not_member|not_couple/.test(message)) return t('room.err.notMember');
  if (/network|fetch|timeout/i.test(message)) return t('room.err.network');
  return t(fallback);
}
