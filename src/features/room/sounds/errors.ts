import { t } from '@/i18n';

import { mediaErrorMessage } from '../media/errors';
import type { SoundProblem } from './logic';

/** A kind message for a sound the phone will not take. */
export function problemMessage(problem: SoundProblem): string {
  return t(`media.sound.err.${problem}`);
}

/** A short message for a failed call about our sounds; the rest is the same as other media. */
export function soundErrorMessage(error: { message?: string } | null | undefined): string {
  const message = error?.message ?? '';
  if (/sound_limit/.test(message)) return t('media.sound.full');
  if (/too_large|maximum allowed size/.test(message)) return t('media.sound.err.tooBig');
  if (/wrong_type|mime type/i.test(message)) return t('media.sound.err.type');
  if (/not_yours/.test(message)) return t('media.sound.err.notYours');
  if (/storage_full|row-level security|not_|no_partner|network|fetch|timeout/i.test(message)) {
    return mediaErrorMessage(error);
  }
  return t('media.sound.err.save');
}
