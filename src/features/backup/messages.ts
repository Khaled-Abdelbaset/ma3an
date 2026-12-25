import type { MessageKey } from '@/i18n/core';

import type { BackupErrorCode } from './errors';

/** One reason, in plain words, with what to do about it. */
export function errorMessageKey(code: BackupErrorCode): MessageKey {
  if (code === 'network') return 'error.network';
  if (code === 'drive' || code === 'other' || code === 'cancelled') return 'backup.err.generic';
  return `backup.err.${code}`;
}
