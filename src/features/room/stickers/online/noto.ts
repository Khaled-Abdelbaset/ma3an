/**
 * Google's Animated Noto Emoji (CC BY 4.0): no key, no account, and the licence allows keeping
 * the files. Arabic search words come from Unicode CLDR.
 */
import type { OnlineSticker, StickerProvider } from './provider';
import { normalise } from './words';

const CATALOG_URL = 'https://googlefonts.github.io/noto-emoji-animation/data/api.json';
const ARABIC_URL =
  'https://cdn.jsdelivr.net/npm/cldr-annotations-full@47.0.0/annotations/ar/annotations.json';
const FILES = 'https://fonts.gstatic.com/s/e/notoemoji/latest';

/** Listed in the catalog, but the server has no picture of them (checked 2026-12-27). */
const NO_FILE = new Set(['a9_fe0f', 'ae_fe0f']);

/** Code points in lower-case hex joined by `_`; nothing else may reach the address. */
const NAME = /^[0-9a-f]{2,5}(_[0-9a-f]{2,5})*$/;

export type NotoCatalog = {
  icons?: { codepoint?: string; categories?: string[]; tags?: string[]; popularity?: number }[];
};
export type Annotations = Record<string, { default?: string[]; tts?: string[] }>;

function emojiOf(name: string): string {
  if (!NAME.test(name)) return '';
  const points = name.split('_').map((hex) => parseInt(hex, 16));
  return points.every((p) => p <= 0x10ffff) ? String.fromCodePoint(...points) : '';
}

export function toStickers(catalog: NotoCatalog, arabic: Annotations): OnlineSticker[] {
  return [...(catalog.icons ?? [])]
    .sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0))
    .flatMap(({ codepoint, categories, tags }) => {
      const emoji = codepoint ? emojiOf(codepoint) : '';
      if (!emoji || NO_FILE.has(codepoint!)) return [];
      // CLDR keys mostly leave out the "show as emoji" mark.
      const names = arabic[emoji] ?? arabic[emoji.replace(/\uFE0F/g, '')];
      return [
        {
          id: `na/${codepoint}`,
          emoji,
          category: categories?.[0] ?? '',
          words: normalise(
            [emoji, ...(tags ?? []), ...(names?.tts ?? []), ...(names?.default ?? [])].join(' '),
          ),
        },
      ];
    });
}

async function json<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return (await response.json()) as T;
}

export const notoAnimated: StickerProvider = {
  prefix: 'na',
  credit: 'Animated Noto Emoji © Google, CC BY 4.0',
  keepsOnDisk: true,
  async loadCatalog() {
    const [catalog, arabic] = await Promise.all([
      json<NotoCatalog>(CATALOG_URL),
      // Without it the search still works in English.
      json<{ annotations?: { annotations?: Annotations } }>(ARABIC_URL).catch(() => null),
    ]);
    return toStickers(catalog, arabic?.annotations?.annotations ?? {});
  },
  async fileUrl(name, animated) {
    // The still is a few KB, for grids; the moving one is a few hundred.
    return NAME.test(name) ? `${FILES}/${name}/${animated ? '512.webp' : '128.png'}` : null;
  },
  emoji: emojiOf,
};
