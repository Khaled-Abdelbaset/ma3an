import { EMOJI_NAMES } from './emoji-names';

/** How words are compared: no harakat or tatweel, and one shape for alef, yaa and taa marbuta. */
function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه');
}

/** The words of a text, an Arabic one also without its "ال" (on both sides alike). */
function words(text: string): string[] {
  return normalise(text)
    .split(/[\s|:;,.!?()"'“”’«»،؛؟\-–—_/&]+/)
    .filter(Boolean)
    .map((word) => (word.length > 3 && word.startsWith('ال') ? word.slice(2) : word));
}

let index: { emoji: string; words: string[] }[] | null = null;

/** Read on the first search, not when the app starts. */
function entries() {
  index ??= EMOJI_NAMES.trim()
    .split('\n')
    .map((line) => {
      const space = line.indexOf(' ');
      return { emoji: line.slice(0, space), words: words(line.slice(space + 1)) };
    });
  return index;
}

/**
 * The emojis whose English or Arabic words begin with every word typed. Those matching more whole
 * words come first, each rank in the picker's order.
 */
export function searchEmojis(query: string): string[] {
  const typed = words(query);
  if (typed.length === 0) return [];
  const found: { emoji: string; whole: number }[] = [];
  for (const entry of entries()) {
    if (!typed.every((t) => entry.words.some((word) => word.startsWith(t)))) continue;
    found.push({ emoji: entry.emoji, whole: typed.filter((t) => entry.words.includes(t)).length });
  }
  return found.sort((a, b) => b.whole - a.whole).map((match) => match.emoji);
}
