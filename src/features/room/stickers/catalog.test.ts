/* eslint-disable @typescript-eslint/no-require-imports -- Node modules, no @types/node in this app */
import { BUILTIN_STICKERS, builtinSticker } from './catalog';

const fs = require('fs') as {
  readFileSync(path: string, encoding: string): string;
  readdirSync(path: string): string[];
};

describe('built-in stickers', () => {
  it('has one sticker per bundled file', () => {
    const files = fs
      .readdirSync(`${process.cwd()}/assets/stickers`)
      .filter((f) => f.endsWith('.png'));
    expect(BUILTIN_STICKERS.map((s) => `noto-u${s.id.slice(5)}.png`).sort()).toEqual(files.sort());
  });

  it('is the list the database accepts', () => {
    const sql = fs.readFileSync(
      `${process.cwd()}/supabase/migrations/20261223160000_reject_unknown_sticker_ids.sql`,
      'utf8',
    );
    const inSql = [...sql.matchAll(/'(noto\/[0-9a-f]+)'/g)].map((m) => m[1]);
    // The comment at the top quotes one id of the spec with a colon, so it is not matched.
    expect(inSql.sort()).toEqual(BUILTIN_STICKERS.map((s) => s.id).sort());
  });

  it('finds a sticker by its id and nothing else', () => {
    expect(builtinSticker('noto/2764')?.emoji).toBe('❤');
    expect(builtinSticker('noto/ffff')).toBeUndefined();
  });
});
