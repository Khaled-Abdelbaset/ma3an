import { t } from '@/i18n';

/** What to tell the person when the native sticker maker fails (its codes are in the module). */
export function makerErrorMessage(error: unknown): string {
  const code = (error as { code?: string } | null)?.code;
  if (code === 'ERR_NO_PLAY_SERVICES') return t('sticker.err.noPlay');
  if (code === 'ERR_OFFLINE') return t('sticker.err.offline');
  if (code === 'ERR_DOWNLOAD') return t('sticker.err.download');
  return t('sticker.err.make');
}
