import { useTranslation } from '@/i18n';

import { builtinSticker } from './catalog';
import { onlineSticker } from './online/registry';
import { photoStickerId } from './photo';
import { statusSticker } from './status-catalog';
import { useStickerPacks } from './use-sticker-packs';

/** What a screen reader says for a sticker: "Sticker" and its emoji, name or pack label. */
export function useStickerName(id: string): string {
  const { t, language } = useTranslation();
  const online = onlineSticker(id);
  const emoji = builtinSticker(id)?.emoji ?? online?.provider.emoji(online.name);
  const drawn = statusSticker(id);
  const { byId } = useStickerPacks(!emoji && !drawn && photoStickerId(id) === null);
  const sticker = byId.get(id);
  const own = language === 'ar' ? drawn?.nameAr : drawn?.nameEn;
  const detail = emoji ?? own ?? (language === 'ar' ? sticker?.labelAr : sticker?.labelEn);
  return detail ? `${t('sticker.one')} ${detail}` : t('sticker.one');
}
