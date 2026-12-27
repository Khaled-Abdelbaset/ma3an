/* eslint-disable @typescript-eslint/no-require-imports -- Node modules, no @types/node in this app */
import { PICTOGRAPHIC, isSingleEmoji } from './emoji';

const nodeFs = require('fs') as { readFileSync(path: string, encoding: string): string };

it.each(['❤️', '☺️', '😠', '👍🏽', '👨‍👩‍👧‍👦', '👩🏽‍❤️‍💋‍👨🏿', '🏳️‍🌈', '🇪🇬', '1️⃣', '🏴󠁧󠁢󠁥󠁮󠁧󠁿', '🫩'])('takes %s', (emoji) =>
  expect(isSingleEmoji(emoji)).toBe(true),
);

it.each([
  '',
  'a',
  '1',
  'hi',
  'مرحبا',
  ' ',
  '❤️❤️',
  '😂 ',
  'a😂',
  '🇪',
  '🏽',
  '\u200D',
  '😂\n',
  null,
  7,
])('refuses %j', (text) => expect(isSingleEmoji(text)).toBe(false));

it('uses the ranges the database uses', () => {
  const sql = nodeFs.readFileSync(
    'supabase/migrations/20270112000000_accept_any_reaction_emoji.sql',
    'utf8',
  );
  expect(sql).toContain(`'[${PICTOGRAPHIC}]'`);
});
