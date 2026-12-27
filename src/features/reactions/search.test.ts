import { ALL_REACTIONS } from './catalog';
import { EMOJI_NAMES } from './emoji-names';
import { searchEmojis } from './search';

it('has words for every emoji the picker offers, in its order', () => {
  const lines = EMOJI_NAMES.trim().split('\n');
  expect(lines.map((line) => line.split(' ')[0])).toEqual(ALL_REACTIONS);
  expect(lines.filter((line) => line.split(' ').length < 2)).toEqual([]);
});

it.each([
  ['angry', '😠'],
  ['ANGR', '😠'],
  ['غاضب', '😠'],
  ['egypt', '🇪🇬'],
  ['مصر', '🇪🇬'],
  ['health worker', '👨‍⚕️'],
  ['red heart', '❤️'],
  ['القلب', '❤️'],
  ['قَلْب', '❤️'],
  ['ابتسامه', '😀'],
])('finds %s', (query, emoji) => expect(searchEmojis(query)).toContain(emoji));

it('puts a whole word before the start of one', () => {
  const found = searchEmojis('car');
  // The carrot comes first in the picker.
  expect(found.indexOf('🚗')).toBeLessThan(found.indexOf('🥕'));
  expect(found).toContain('🥕');
});

it('finds nothing for nothing, or for no such word', () => {
  expect(searchEmojis('')).toEqual([]);
  expect(searchEmojis('  : ')).toEqual([]);
  expect(searchEmojis('zzzzqq')).toEqual([]);
  expect(searchEmojis('angry zzzzqq')).toEqual([]);
});
