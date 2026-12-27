import { deleteBack, insertEmoji } from './emoji-input';

const at = (n: number) => ({ start: n, end: n });

it('puts an emoji at the cursor, or over the selection', () => {
  expect(insertEmoji('صباح خير', at(4), '☀️', 100)).toEqual({ text: 'صباح☀️ خير', cursor: 6 });
  expect(insertEmoji('hello', { start: 1, end: 4 }, '😂', 100)).toEqual({
    text: 'h😂o',
    cursor: 3,
  });
  expect(insertEmoji('', at(9), '❤️', 100)).toEqual({ text: '❤️', cursor: 2 });
});

it('stops at the longest message', () => {
  expect(insertEmoji('abc', at(3), '😂', 4)).toBeNull();
  expect(insertEmoji('abc', at(3), '😂', 5)).not.toBeNull();
});

it.each(['a', 'م', '😂', '❤️', '👍🏽', '👨‍👩‍👧', '🇪🇬', '1️⃣', '🏴󠁧󠁢󠁥󠁮󠁧󠁿'])('takes back %s in one go', (last) => {
  const text = `hi ${last}`;
  expect(deleteBack(text, at(text.length))).toEqual({ text: 'hi ', cursor: 3 });
});

it('takes one flag of two, the selection, and nothing at the start', () => {
  expect(deleteBack('🇪🇬🇪🇬', at(8)).text).toBe('🇪🇬');
  expect(deleteBack('hello', { start: 1, end: 4 })).toEqual({ text: 'ho', cursor: 1 });
  expect(deleteBack('hi', at(0))).toEqual({ text: 'hi', cursor: 0 });
  expect(deleteBack('ab', at(1))).toEqual({ text: 'b', cursor: 0 });
});
