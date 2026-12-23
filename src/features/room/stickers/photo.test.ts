import { newClientId } from '../logic';

import { photoItemId, photoStickerId, pickable, stickerPath } from './photo';

const ID = '22222222-0000-0000-0000-000000000001';

describe('photo sticker ids', () => {
  it('round-trips the message id and fits the database format', () => {
    const itemId = photoItemId(newClientId());
    expect(itemId).toMatch(/^[a-z0-9_-]+\/[a-z0-9_-]+$/);
    expect(itemId.length).toBeLessThanOrEqual(64);
    expect(photoStickerId(photoItemId(ID))).toBe(ID);
    expect(photoStickerId('noto/2764')).toBeNull();
    expect(photoStickerId('u/../x')).toBeNull();
  });

  it('stores one file per sticker in the space folder', () => {
    expect(stickerPath('s', ID)).toBe(`s/${ID}.webp`);
  });

  it('leaves removed photo stickers out of recents, and keeps built-in ones', () => {
    const ids = ['noto/2764', photoItemId(ID)];
    expect(pickable(ids, new Set([photoItemId(ID)]))).toEqual(ids);
    expect(pickable(ids, new Set())).toEqual(['noto/2764']);
    expect(pickable(ids, null)).toEqual(['noto/2764']);
  });
});
