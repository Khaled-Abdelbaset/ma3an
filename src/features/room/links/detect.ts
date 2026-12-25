/** MA3-322 (V4-8): finding links in the words of a message. Pure. */

export type Piece = { text: string; link: boolean };

/**
 * `http://`, `https://` and `www.` only: a bare "name.com" is too easily a typo or a file name.
 * A link ends at a space, a quote, an angle bracket or an invisible direction mark.
 */
const CANDIDATE = /(?:https?:\/\/|www\.)[^\s<>"\u200e\u200f\u202a-\u202e\u2066-\u2069]+/gi;
/** Punctuation that ends a sentence rather than a link, Arabic included. */
const TRAILING = /[.,!?;:'*_~»«…،؛؟۔]$/;
const PAIRS: Record<string, string> = { ')': '(', ']': '[', '}': '{' };

function count(text: string, char: string): number {
  return text.split(char).length - 1;
}

function trim(candidate: string): string {
  let link = candidate;
  for (;;) {
    const last = link.slice(-1);
    // A closing bracket belongs to the link only when the link opened it.
    const unmatched = last in PAIRS && count(link, last) > count(link, PAIRS[last]);
    if (!TRAILING.test(last) && !unmatched) return link;
    link = link.slice(0, -1);
  }
}

/** The address to open for a link as typed, or null when it is not a web address. */
export function hrefOf(link: string): string | null {
  const href = /^www\./i.test(link) ? `https://${link}` : link;
  const match = /^https?:\/\/([^/?#\\]+)/i.exec(href);
  if (!match) return null;
  // "user@host" reads as one site and opens another.
  if (match[1].includes('@')) return null;
  const host = match[1].replace(/:\d*$/, '');
  return /^(\[[0-9a-f:.]+\]|[^.:[\]]+(\.[^.:[\]]+)+\.?|localhost)$/i.test(host) ? href : null;
}

export function hostOf(href: string): string {
  const match = /^https?:\/\/([^/?#\\]+)/i.exec(href);
  return (match?.[1] ?? '')
    .replace(/:\d*$/, '')
    .replace(/^www\./i, '')
    .toLowerCase();
}

/**
 * False for this phone and the home network. A preview is shown to the partner, and a page only
 * the sender's phone can reach (a router, a local device) has no business in it.
 */
export function isPublicHref(href: string): boolean {
  const host = hostOf(href).replace(/\.$/, '');
  if (!host.includes('.') || host.startsWith('[')) return false;
  if (/\.(local|localhost|internal|lan|home|arpa)$/.test(host)) return false;
  // A real domain ends in letters; anything numeric is an address written one way or another.
  const last = host.slice(host.lastIndexOf('.') + 1);
  if (!/^(\d+|0x[0-9a-f]*)$/.test(last)) return true;
  const ip = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!ip) return false;
  const [a, b] = [Number(ip[1]), Number(ip[2])];
  return !(
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 224 ||
    (a === 100 && b >= 64 && b < 128) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b < 32) ||
    (a === 192 && b === 168)
  );
}

/** The words cut into plain text and links, in order. */
export function splitLinks(text: string): Piece[] {
  const pieces: Piece[] = [];
  let done = 0;
  for (const match of text.matchAll(CANDIDATE)) {
    // "awww.no" is not a link.
    if (match.index > 0 && /[a-z0-9@./-]/i.test(text[match.index - 1])) continue;
    const link = trim(match[0]);
    if (!hrefOf(link)) continue;
    if (match.index > done) pieces.push({ text: text.slice(done, match.index), link: false });
    pieces.push({ text: link, link: true });
    done = match.index + link.length;
  }
  if (done < text.length) pieces.push({ text: text.slice(done), link: false });
  return pieces;
}

export function findLinks(text: string): string[] {
  return splitLinks(text)
    .filter((piece) => piece.link)
    .map((piece) => piece.text);
}
