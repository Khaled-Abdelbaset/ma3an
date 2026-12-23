import { t } from '@/i18n';

/** A short message for a failed board call. The database answers with plain codes. */
export function boardErrorMessage(error: { message?: string } | null | undefined): string {
  const message = error?.message ?? '';
  if (/board_full/.test(message)) return t('board.err.full');
  if (/rate_limited/.test(message)) return t('board.err.rateLimited');
  if (/no_partner/.test(message)) return t('room.err.noPartner');
  if (/not_member|not_couple/.test(message)) return t('room.err.notMember');
  if (/network|fetch|timeout/i.test(message)) return t('room.err.network');
  return t('board.err.generic');
}
