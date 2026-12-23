import { t, type MessageKey } from '@/i18n';

/** A short message for a failed lock call. The database answers with plain codes. */
export function lockErrorMessage(error: { message?: string } | null | undefined): string {
  const message = error?.message ?? '';
  const known: [RegExp, MessageKey][] = [
    [/no_partner/, 'roomLock.err.noPartner'],
    [/no_request/, 'roomLock.err.noRequest'],
    [/no_lock/, 'roomLock.err.noLock'],
    [/not_creator/, 'roomLock.settings.creatorOnly'],
    [/invalid_input/, 'roomLock.err.invalid'],
    [/not_couple/, 'room.err.notMember'],
    [/network|fetch|timeout/i, 'room.err.network'],
  ];
  const found = known.find(([pattern]) => pattern.test(message));
  return t(found ? found[1] : 'error.generic');
}
