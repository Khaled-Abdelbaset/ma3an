import { t } from '@/i18n';

/** A short message for a failed photo sticker call. The database answers with plain codes. */
export function photoStickerError(error: { message?: string } | null | undefined): string {
  const message = error?.message ?? '';
  if (/sticker_limit/.test(message)) return t('sticker.err.limit');
  if (/not_member|not_couple|not_found|row-level security/.test(message)) {
    return t('room.err.notMember');
  }
  if (/network|fetch|timeout/i.test(message)) return t('room.err.network');
  return t('sticker.err.save');
}
