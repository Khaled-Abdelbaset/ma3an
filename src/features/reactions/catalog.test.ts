import { ALL_REACTIONS, RECENT_MAX, parseRecent, withRecent } from './catalog';
import { isSingleEmoji } from './emoji';
import { EMOJIS } from './logic';

it('offers only what the database accepts', () => {
  expect(ALL_REACTIONS.filter((emoji) => !isSingleEmoji(emoji))).toEqual([]);
});

it('keeps about eighty, each once, with the first six among them', () => {
  expect(ALL_REACTIONS.length).toBeGreaterThanOrEqual(75);
  expect(new Set(ALL_REACTIONS).size).toBe(ALL_REACTIONS.length);
  for (const emoji of EMOJIS) expect(ALL_REACTIONS).toContain(emoji);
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
