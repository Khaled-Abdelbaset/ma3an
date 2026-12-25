/**
 * MA3-322 (V4-8): what a preview is, how it is read out of a page, and how it is checked before
 * it is shown. Pure. A page and a partner's row are both untrusted: only short plain text and the
 * bytes of a small picture come through.
 */
import { findLinks } from './detect';

export type LinkPreview = {
  v: 1;
  /** The link exactly as it is written in the message. */
  url: string;
  title: string;
  description?: string;
  site?: string;
  /** A small JPEG as base64: the reader's phone fetches nothing. */
  image?: string;
  width?: number;
  height?: number;
};

export const TITLE_MAX = 200;
export const DESCRIPTION_MAX = 300;
export const SITE_MAX = 80;
export const IMAGE_MAX = 48000;

export type PageMeta = {
  title: string;
  description?: string;
  site?: string;
  imageUrl?: string;
};

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  laquo: '«',
  raquo: '»',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
  middot: '·',
};

function decode(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
    if (name[0] !== '#') return ENTITIES[name.toLowerCase()] ?? whole;
    const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : Number(name.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
  });
}

/**
 * One line of at most `max` characters, without control characters or the marks that can turn
 * the reading order around (a way to disguise what a text says).
 */
export function cleanText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  const line = value
    .replace(/[\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/[\s\u0000-\u001f\u007f-\u009f]+/g, ' ')
    .trim();
  // By code points: an emoji is not cut in half, and the database counts the same way.
  const chars = [...line];
  return chars.length <= max ? line : `${chars.slice(0, max - 1).join('')}…`;
}

/** Comments, scripts and styles. An unclosed one runs to the end, so this stays linear. */
const NOT_MARKUP = /<!--[\s\S]*?(?:-->|$)|<(script|style)\b[\s\S]*?(?:<\/\1\s*>|$)/gi;
const META = /<meta\b(?:[^>"']|"[^"]{0,4000}"|'[^']{0,4000}'){0,200}>/gi;
const ATTRIBUTE = /([a-z_:][-\w:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi;

function metaTags(html: string): Map<string, string> {
  const tags = new Map<string, string>();
  for (const [tag] of html.matchAll(META)) {
    const attributes: Record<string, string> = {};
    for (const [, name, double, single, bare] of tag.matchAll(ATTRIBUTE)) {
      attributes[name.toLowerCase()] = double ?? single ?? bare ?? '';
    }
    const key = (attributes.property ?? attributes.name)?.toLowerCase();
    const content = attributes.content?.trim();
    // The first one counts, as with other readers of these tags.
    if (key && content && !tags.has(key)) tags.set(key, decode(content));
  }
  return tags;
}

/** What a page says about itself, or null when it has no title. `base` resolves its picture. */
export function parsePage(source: string, base: string): PageMeta | null {
  const html = source.replace(NOT_MARKUP, ' ');
  const tags = metaTags(html);
  const first = (...keys: string[]) => keys.map((key) => tags.get(key)).find(Boolean);
  const title = cleanText(
    first('og:title', 'twitter:title') ??
      decode(/<title\b[^>]*>([^<]*)<\/title>/i.exec(html)?.[1] ?? ''),
    TITLE_MAX,
  );
  // A replacement character means a page in an encoding this phone read wrongly.
  if (!title || title.includes('\ufffd')) return null;
  const readable = (value: string) => (value.includes('\ufffd') ? '' : value);
  const description = readable(
    cleanText(first('og:description', 'twitter:description', 'description'), DESCRIPTION_MAX),
  );
  const site = readable(cleanText(first('og:site_name'), SITE_MAX));
  const picture = first('og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src');
  let imageUrl: string | undefined;
  if (picture) {
    try {
      imageUrl = new URL(picture, base).href;
    } catch {
      // A broken address: a card without a picture.
    }
  }
  return {
    title,
    ...(description ? { description } : {}),
    ...(site ? { site } : {}),
    ...(imageUrl ? { imageUrl } : {}),
  };
}

const side = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= 2000;

/**
 * The stored preview, checked again on the reader's side, or null. Its link must be one the words
 * themselves show, so a card can never lead somewhere else than the message says.
 */
export function readPreview(value: unknown, text: string | null): LinkPreview | null {
  if (!text || typeof value !== 'object' || value === null) return null;
  const raw = value as Record<string, unknown>;
  const url = raw.url;
  if (raw.v !== 1 || typeof url !== 'string' || !findLinks(text).includes(url)) return null;
  const title = cleanText(raw.title, TITLE_MAX);
  if (!title) return null;
  const description = cleanText(raw.description, DESCRIPTION_MAX);
  const site = cleanText(raw.site, SITE_MAX);
  const { image, width, height } = raw;
  const picture =
    typeof image === 'string' &&
    image.length > 0 &&
    image.length <= IMAGE_MAX &&
    /^[A-Za-z0-9+/]+={0,2}$/.test(image) &&
    side(width) &&
    side(height)
      ? { image, width, height }
      : {};
  return {
    v: 1,
    url,
    title,
    ...(description ? { description } : {}),
    ...(site ? { site } : {}),
    ...picture,
  };
}
