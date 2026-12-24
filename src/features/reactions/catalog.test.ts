/* eslint-disable @typescript-eslint/no-require-imports -- Node modules, no @types/node in this app */
import { ALL_REACTIONS, RECENT_MAX, parseRecent, withRecent } from './catalog';
import { EMOJIS } from './logic';

const nodeFs = require('fs') as {
  readFileSync(path: string, encoding: string): string;
  readdirSync(path: string): string[];
};

/** The list in the newest migration that defines `set_reaction()`. */
function serverList(): string[] {
  const dir = `${process.cwd()}/supabase/migrations`;
  const sql = nodeFs
    .readdirSync(dir)
    .sort()
    .map((file) => nodeFs.readFileSync(`${dir}/${file}`, 'utf8'))
    .filter((text) => /function public\.set_reaction\(/.test(text))
    .pop()!;
  const list = /p_emoji not in \(([\s\S]*?)\) then/.exec(sql)![1];
  return [...list.matchAll(/'([^']+)'/g)].map((match) => match[1]);
}

it('offers exactly what the database accepts', () => {
  expect([...ALL_REACTIONS].sort()).toEqual(serverList().sort());
});

it('keeps about eighty, each once, with the first six among them', () => {
  expect(ALL_REACTIONS.length).toBeGreaterThanOrEqual(75);
  expect(new Set(ALL_REACTIONS).size).toBe(ALL_REACTIONS.length);
  for (const emoji of EMOJIS) expect(ALL_REACTIONS).toContain(emoji);
  // The database column holds 16 characters.
  for (const emoji of ALL_REACTIONS) expect([...emoji].length).toBeLessThanOrEqual(16);
});

it('puts the last used one first, once, and forgets the oldest', () => {
  expect(withRecent(['😂', '❤️'], '❤️')).toEqual(['❤️', '😂']);
  expect(withRecent(ALL_REACTIONS.slice(0, RECENT_MAX), '☕')).toHaveLength(RECENT_MAX);
});

it('reads back only what is still offered', () => {
  expect(parseRecent('["❤️","nope","❤️"]')).toEqual(['❤️']);
  expect(parseRecent('{}')).toEqual([]);
  expect(parseRecent('broken')).toEqual([]);
  expect(parseRecent(null)).toEqual([]);
});
