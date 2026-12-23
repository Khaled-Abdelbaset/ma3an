import { getAsset, type AssetSource } from '@/lib/assets';
import { assets } from '@/lib/assetRegistry';

/**
 * The stickers that ship inside the app (docs/STICKERS.md). A message stores only the id, so an
 * older app that does not know a newer id shows a placeholder. The database keeps the same list
 * (private.sticker_sendable); `catalog.test.ts` fails when the two differ.
 */
const NOTO = [
  '2764',
  '1f970',
  '1f60d',
  '1f618',
  '1f617',
  '1f917',
  '1f602',
  '1f923',
  '1f60a',
  '1f642',
  '1f622',
  '1f62d',
  '1f621',
  '1f97a',
  '1f634',
  '1f914',
  '1f44d',
  '1f44f',
  '1f64f',
  '1f389',
  '1f525',
  '1f339',
  '1f495',
  '1f48b',
] as const;

export type BuiltinSticker = {
  /** What a message stores, e.g. 'noto/2764'. */
  id: string;
  source: AssetSource;
  /** The emoji itself: screen readers already know its name in the phone's language. */
  emoji: string;
};

export const BUILTIN_STICKERS: readonly BuiltinSticker[] = NOTO.map((code) => ({
  id: `noto/${code}`,
  source: getAsset(assets, 'sticker', `noto-u${code}`).source,
  emoji: String.fromCodePoint(parseInt(code, 16)),
}));

const BY_ID = new Map(BUILTIN_STICKERS.map((sticker) => [sticker.id, sticker]));

export function builtinSticker(id: string): BuiltinSticker | undefined {
  return BY_ID.get(id);
}
