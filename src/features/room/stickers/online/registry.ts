import { notoAnimated } from './noto';
import type { StickerProvider } from './provider';

export const PROVIDERS: readonly StickerProvider[] = [notoAnimated];

/** The library behind an id and the name inside it, or null for any other sticker. */
export function onlineSticker(id: string): { provider: StickerProvider; name: string } | null {
  const slash = id.indexOf('/');
  const provider = PROVIDERS.find((p) => p.prefix === id.slice(0, slash));
  const name = id.slice(slash + 1);
  return provider && provider.emoji(name) ? { provider, name } : null;
}
