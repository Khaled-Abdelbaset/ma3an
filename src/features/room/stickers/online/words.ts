/** Makes typed words and catalog words comparable: case, harakat and the usual Arabic spellings. */
export function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640\uFE0F]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[:\-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * The stickers of a category (all of them when null) that match every typed word, in the order
 * given.
 */
export function searchStickers<T extends { category: string; words: string }>(
  stickers: readonly T[],
  typed: string,
  category: string | null,
): T[] {
  const words = normalise(typed).split(' ').filter(Boolean);
  return stickers.filter(
    (s) =>
      (category === null || s.category === category) && words.every((w) => s.words.includes(w)),
  );
}
