/**
 * MA3-322 (V4-8): the sender's phone reads the page and makes the preview. Everything that comes
 * back is untrusted and bounded: web addresses only, limited bytes, limited time, no cookies.
 * Any failure means "no preview".
 */
import { fetch } from 'expo/fetch';

import { hostOf, hrefOf, isPublicHref } from './detect';
import { IMAGE_MAX, parsePage, type LinkPreview } from './preview';
import { shrinkPicture } from './picture';

/** Large pages put their tags late, but never past this. */
const PAGE_BYTES = 1024 * 1024;
const PICTURE_BYTES = 3 * 1024 * 1024;
const TIMEOUT_MS = 8000;
const AGENT = 'Mozilla/5.0 (compatible; LinkPreview/1.0)';

type Fetched = { bytes: Uint8Array; url: string };

const HEAD_END = '</head>';

function endsHead(chunk: Uint8Array): boolean {
  for (let i = chunk.indexOf(60); i >= 0; i = chunk.indexOf(60, i + 1)) {
    let n = 1;
    while (n < HEAD_END.length && (chunk[i + n] | 0x20) === (HEAD_END.charCodeAt(n) | 0x20)) n++;
    if (n === HEAD_END.length) return true;
  }
  return false;
}

/**
 * At most `max` bytes of an address. A page is cut there (or at the end of its head), a picture
 * that is larger is refused.
 */
async function download(
  href: string,
  accept: string,
  type: RegExp,
  max: number,
  isPage: boolean,
): Promise<Fetched | null> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(href, {
      headers: { Accept: accept, 'User-Agent': AGENT },
      credentials: 'omit',
      signal: abort.signal,
    });
    // Where it ended up after redirects must pass the same test as where it started.
    const url = response.url || href;
    const declared = Number(response.headers.get('content-length') ?? 0);
    if (
      !response.ok ||
      !isPublicHref(url) ||
      !type.test(response.headers.get('content-type') ?? '') ||
      (!isPage && declared > max) ||
      !response.body
    ) {
      abort.abort();
      return null;
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      size += value.length;
      if (!isPage && size > max) {
        await reader.cancel();
        return null;
      }
      if (isPage && (size >= max || endsHead(value))) {
        await reader.cancel();
        break;
      }
    }
    const bytes = new Uint8Array(size);
    let at = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, at);
      at += chunk.length;
    }
    return { bytes, url };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** The picture as a small JPEG, or nothing: a card without one is still a card. */
async function picture(imageUrl: string) {
  const href = hrefOf(imageUrl);
  if (!href || !isPublicHref(href)) return {};
  // No SVG: it is a document, not a picture.
  const got = await download(
    href,
    'image/*',
    /^image\/(jpe?g|png|webp|gif)/i,
    PICTURE_BYTES,
    false,
  );
  if (!got) return {};
  const small = await shrinkPicture(got.bytes, IMAGE_MAX);
  return small ?? {};
}

/** The preview of one link as written in a message, or null. Never throws. */
export async function buildPreview(link: string): Promise<LinkPreview | null> {
  try {
    const href = hrefOf(link);
    if (!href || !isPublicHref(href)) return null;
    const page = await download(
      href,
      'text/html,application/xhtml+xml',
      /^(text\/html|application\/xhtml\+xml)/i,
      PAGE_BYTES,
      true,
    );
    if (!page) return null;
    const meta = parsePage(new TextDecoder().decode(page.bytes), page.url);
    if (!meta) return null;
    const { imageUrl, ...words } = meta;
    return {
      v: 1,
      url: link,
      ...words,
      site: words.site ?? hostOf(page.url),
      ...(imageUrl ? await picture(imageUrl) : {}),
    };
  } catch {
    return null;
  }
}
