/* eslint-disable @typescript-eslint/no-require-imports -- Node modules, no @types/node in this app */
import { BUILTIN_STICKERS, builtinSticker } from './catalog';

const fs = require('fs') as {
  readFileSync(path: string, encoding: string): string;
  readdirSync(path: string): string[];
};

const { packFiles } = require('../../../../scripts/upload-sticker-packs') as {
  packFiles(): { local: string; remote: string }[];
};

describe('built-in stickers', () => {
  it('accounts for every file: bundled in the app, or uploaded to a server pack', () => {
    const files = fs
      .readdirSync(`${process.cwd()}/assets/stickers`)
      .filter((f) => f.endsWith('.png'));
    const bundled = BUILTIN_STICKERS.map((s) => `noto-u${s.id.slice(5)}.png`);
    const server = packFiles().map((f) => f.local.replace('assets/stickers/', ''));
    expect(server).toHaveLength(24);
    expect([...bundled, ...server].sort()).toEqual(files.sort());
  });

  it('is the list the database accepts, in every migration that writes it', () => {
    const dir = `${process.cwd()}/supabase/migrations`;
    const lists = fs
      .readdirSync(dir)
      .map((file) => fs.readFileSync(`${dir}/${file}`, 'utf8'))
      .filter((sql) => sql.includes('function private.sticker_sendable'))
      .map((sql) => [...sql.matchAll(/'(noto\/[0-9a-f]+)'/g)].map((m) => m[1]).sort());
    expect(lists.length).toBeGreaterThan(0);
    for (const list of lists) expect(list).toEqual(BUILTIN_STICKERS.map((s) => s.id).sort());
  });

  it('finds a sticker by its id and nothing else', () => {
    expect(builtinSticker('noto/2764')?.emoji).toBe('❤');
    expect(builtinSticker('noto/ffff')).toBeUndefined();
  });
});
