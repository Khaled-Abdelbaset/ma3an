import { t } from '@/i18n';

import { COUNTER_MAX, COUNTER_MIN } from './validation';

/**
 * Turns a Supabase/Postgres error from the habits table into a clear message.
 * Codes come from the policies and constraints in docs/DATABASE.md:
 *  - 42501: RLS denied the write, so the caller isn't a member of the space.
 *  - 23514: a check constraint failed (title length, or kind/target mismatch).
 *  - 23503: foreign key failed, e.g. the section was deleted by another member meanwhile.
 *  - PGRST116 / `not_found`: the habit no longer exists (another member deleted it).
 */
export function habitErrorMessage(error: { code?: string; message?: string }): string {
  const code = error.code ?? '';
  const message = (error.message ?? '').toLowerCase();

  if (code === '42501' || message.includes('row-level security')) {
    return t('habit.err.forbidden');
  }
  if (code === '23514') {
    return t('habit.err.constraint', { min: COUNTER_MIN, max: COUNTER_MAX });
  }
  if (code === '23503') {
    return t('habit.err.sectionGone');
  }
  if (code === 'PGRST116' || code === 'not_found') {
    return t('habit.err.notFound');
  }
  if (message.includes('network') || message.includes('fetch')) {
    return t('error.network');
  }
  return t('error.generic');
}
