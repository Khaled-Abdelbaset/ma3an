import { useTranslation } from '@/i18n';

import { builtinSticker } from './catalog';
import { photoStickerId } from './photo';
import { useStickerPacks } from './use-sticker-packs';

/** What a screen reader says for a sticker: "Sticker" and its emoji or pack label. */
export function useStickerName(id: string): string {
  const { t, language } = useTranslation();
  const emoji = builtinSticker(id)?.emoji;
  const { byId } = useStickerPacks(!emoji && photoStickerId(id) === null);
  const sticker = byId.get(id);
  const detail = emoji ?? (language === 'ar' ? sticker?.labelAr : sticker?.labelEn);
  return detail ? `${t('sticker.one')} ${detail}` : t('sticker.one');
}
