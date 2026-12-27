/* eslint-disable @typescript-eslint/no-require-imports -- a Node module, no @types/node here */
import { ALL_REACTIONS, RECENT_MAX, parseRecent, withRecent } from './catalog';
import { isSingleEmoji } from './emoji';
import { EMOJIS } from './logic';

it('offers only what the database accepts', () => {
  expect(ALL_REACTIONS.filter((emoji) => !isSingleEmoji(emoji))).toEqual([]);
});

const rgi = require(
  `${process.cwd()}/node_modules/regenerate-unicode-properties/Property_of_Strings/RGI_Emoji.js`,
) as { strings: Set<string>; characters: { toArray(): number[] } };

/** Newer than Emoji 15.0, or a hair part that is not offered on its own. */
const LEFT_OUT =
  /^[\u{1F9B0}-\u{1F9B3}\u{1FA89}\u{1FA8A}-\u{1FA8F}\u{1FABE}\u{1FAC6}\u{1FAC8}-\u{1FACD}\u{1FADC}\u{1FADD}\u{1FADF}\u{1FAE9}-\u{1FAEB}\u{1FAEF}\u{1FAF9}\u{1FAFA}\u{1F6D8}\u{1F6D9}]$/u;

it('offers every standard emoji up to Emoji 15.0', () => {
  const offered = new Set(ALL_REACTIONS);
  const single = rgi.characters.toArray().map((point) => String.fromCodePoint(point));
  const missing = single.filter(
    (e) => !offered.has(e) && !LEFT_OUT.test(e) && !/[\u{1F3FB}-\u{1F3FF}]/u.test(e),
  );
  expect(missing).toEqual([]);
});

it('offers only standard emojis, each once, the quick ones among them', () => {
  const standard = new Set([
    ...rgi.strings,
    ...rgi.characters.toArray().map((point) => String.fromCodePoint(point)),
  ]);
  expect(ALL_REACTIONS.filter((e) => !standard.has(e))).toEqual([]);
  expect(new Set(ALL_REACTIONS).size).toBe(ALL_REACTIONS.length);
  for (const emoji of [...EMOJIS, '😠']) expect(ALL_REACTIONS).toContain(emoji);
});

it('puts the last used one first, once, and forgets the oldest', () => {
  expect(withRecent(['😂', '❤️'], '❤️')).toEqual(['❤️', '😂']);
  expect(withRecent(ALL_REACTIONS.slice(0, RECENT_MAX), '☕')).toHaveLength(RECENT_MAX);
});

it('reads back only single emojis', () => {
  expect(parseRecent('["❤️","nope","❤️"]')).toEqual(['❤️']);
  expect(parseRecent('{}')).toEqual([]);
  expect(parseRecent('broken')).toEqual([]);
  expect(parseRecent(null)).toEqual([]);
});
