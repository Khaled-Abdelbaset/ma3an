import { stickersById, toPacks, type PackRow } from './packs';

const pack = (id: string, position: number, names: string[], hidden = false): PackRow => ({
  id,
  title_ar: id,
  title_en: id,
  credit: 'own work',
  position,
  hidden,
  pack_stickers: names.map((name, i) => ({
    name,
    format: 'webp',
    label_ar: name,
    label_en: name,
    position: names.length - i,
  })),
});

describe('server sticker packs', () => {
  it('is empty for an empty catalog, and leaves out a pack with no stickers', () => {
    expect(toPacks([])).toEqual([]);
    expect(toPacks([pack('a', 0, [])])).toEqual([]);
  });

  it('orders packs and stickers and builds ids and paths', () => {
    const packs = toPacks([pack('b', 2, ['x', 'y']), pack('a', 1, ['z'])]);
    expect(packs.map((p) => p.id)).toEqual(['a', 'b']);
    expect(packs[1].stickers.map((s) => s.id)).toEqual(['b/y', 'b/x']);
    expect(packs[1].stickers[0].path).toBe('b/y.webp');
  });

  it('still knows the stickers of a hidden pack', () => {
    const byId = stickersById(toPacks([pack('old', 0, ['bye'], true)]));
    expect(byId.get('old/bye')?.path).toBe('old/bye.webp');
  });
});
