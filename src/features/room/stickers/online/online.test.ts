import { toStickers } from './noto';
import { onlineSticker } from './registry';
import { normalise, searchStickers } from './words';

const stickers = toStickers(
  {
    icons: [
      { codepoint: '1f600', categories: ['Smileys and emotions'], tags: [':grin:'], popularity: 2 },
      { codepoint: '2764_fe0f', categories: ['Symbols'], tags: [':red-heart:'], popularity: 9 },
      { codepoint: '../x', categories: [], tags: [] },
    ],
  },
  { '❤': { tts: ['قلب أحمر'], default: ['حُبّ'] } },
);

describe('online sticker library', () => {
  it('lists the most used first and drops an id it cannot address', () => {
    expect(stickers.map((s) => s.id)).toEqual(['na/2764_fe0f', 'na/1f600']);
  });

  it('searches in Arabic and English, whatever the spelling', () => {
    expect(searchStickers(stickers, 'احمر', null).map((s) => s.id)).toEqual(['na/2764_fe0f']);
    expect(searchStickers(stickers, 'حب', null)).toHaveLength(1);
    expect(searchStickers(stickers, 'Red HEART', null)).toHaveLength(1);
    expect(searchStickers(stickers, '❤', null)).toHaveLength(1);
    expect(searchStickers(stickers, 'heart', 'Smileys and emotions')).toEqual([]);
    expect(searchStickers(stickers, '  ', null)).toHaveLength(2);
    expect(normalise('مُسْتَشْفَى')).toBe('مستشفي');
  });

  it('addresses a file from the id alone', async () => {
    const found = onlineSticker('na/1f600');
    expect(await found!.provider.fileUrl(found!.name, true)).toBe(
      'https://fonts.gstatic.com/s/e/notoemoji/latest/1f600/512.webp',
    );
    expect(await found!.provider.fileUrl(found!.name, false)).toMatch(/1f600\/128\.png$/);
    expect(found!.provider.emoji('1f600')).toBe('😀');
  });

  it('knows no other sticker, nor a name that is not code points', () => {
    for (const id of ['noto/2764', 'cats/hug', 'na/..', 'na/ffffff', 'na/', 'u/1f600']) {
      expect(onlineSticker(id)).toBeNull();
    }
  });
});
