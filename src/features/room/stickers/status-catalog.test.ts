/* eslint-disable @typescript-eslint/no-require-imports -- Node modules, no @types/node in this app */
import { PRESETS } from '@/features/status/logic';

import { pickable } from './photo';
import { PLAYING_MAX, takePlaySlot } from './play-slots';
import { itemLayer, sceneLayers } from './status-art';
import { STATUS_STICKERS, statusSticker } from './status-catalog';

const fs = require('fs') as {
  readFileSync(path: string, encoding: string): string;
  readdirSync(path: string): string[];
};

const ids = STATUS_STICKERS.map((s) => s.id);

describe('status stickers', () => {
  it('has several for every status preset, under ids the message column accepts', () => {
    for (const preset of PRESETS) {
      const own = STATUS_STICKERS.filter((s) => s.preset === preset.id);
      expect(own.length).toBeGreaterThanOrEqual(4);
    }
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(id).toMatch(/^st\/[a-z0-9-]+$/);
      expect(id.length).toBeLessThanOrEqual(64);
    }
  });

  it('names each one in Arabic and English, differently', () => {
    for (const s of STATUS_STICKERS) {
      expect(s.nameAr).toMatch(/[\u0600-\u06FF]/);
      expect(s.nameEn).toMatch(/[A-Za-z]/);
    }
    expect(new Set(STATUS_STICKERS.map((s) => s.nameAr)).size).toBe(ids.length);
    expect(new Set(STATUS_STICKERS.map((s) => s.nameEn)).size).toBe(ids.length);
  });

  it('is the list the database accepts in the newest migration that writes it', () => {
    const dir = `${process.cwd()}/supabase/migrations`;
    const newest = fs
      .readdirSync(dir)
      .sort()
      .map((file) => fs.readFileSync(`${dir}/${file}`, 'utf8'))
      .filter((sql) => sql.includes('function private.sticker_sendable'))
      .pop()!;
    const listed = [...newest.matchAll(/'(st\/[a-z0-9-]+)'/g)].map((m) => m[1]);
    expect(listed.sort()).toEqual([...ids].sort());
  });

  it('draws every one, with each path and placement made of real numbers', () => {
    for (const { scene } of STATUS_STICKERS) {
      const layers = [
        ...sceneLayers(scene.friends, scene.props),
        ...(scene.floaters ?? []).map(itemLayer),
      ];
      for (const layer of layers) {
        expect(layer.shapes.length).toBeGreaterThan(0);
        expect(`${layer.transform} ${layer.shapes.map((s) => s.d).join(' ')}`).not.toMatch(
          /NaN|undefined/,
        );
      }
    }
  });

  it('are all different drawings', () => {
    const scenes = STATUS_STICKERS.map((s) => JSON.stringify(s.scene));
    expect(new Set(scenes).size).toBe(ids.length);
  });

  it('can be picked again from recents and favourites', () => {
    expect(pickable(['st/love-hug', 'st/gone'], null, new Set())).toEqual(['st/love-hug']);
    expect(statusSticker('st/love-hug')?.preset).toBe('love');
  });
});

describe('play slots', () => {
  it('lets only a few move at once, and a turn given back twice counts once', () => {
    const taken = Array.from({ length: PLAYING_MAX }, takePlaySlot);
    expect(taken.every(Boolean)).toBe(true);
    expect(takePlaySlot()).toBeNull();
    taken[0]!();
    taken[0]!();
    const next = takePlaySlot();
    expect(next).not.toBeNull();
    expect(takePlaySlot()).toBeNull();
    next!();
    taken.slice(1).forEach((release) => release!());
  });
});
