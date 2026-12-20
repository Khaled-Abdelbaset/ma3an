import { meetsAA } from '@/lib/contrast';

import { PHOTO_SCRIM, scrimmedGray } from './photo-scrim';

const hex = (g: number) => `#${g.toString(16).padStart(2, '0').repeat(3)}`;

describe('photo scrim', () => {
  it('is light: the veil over the photo stays under 10% black', () => {
    const alpha = Number(/,([\d.]+)\)$/.exec(PHOTO_SCRIM.veil)?.[1]);
    expect(alpha).toBeLessThanOrEqual(0.1);
  });

  it('keeps white title text readable on a bright photo (large text, 3:1)', () => {
    expect(meetsAA('#FFFFFF', hex(scrimmedGray(200)), true)).toBe(true);
  });

  it('keeps white text readable on a mid-tone photo (normal text, 4.5:1)', () => {
    expect(meetsAA('#FFFFFF', hex(scrimmedGray(150)))).toBe(true);
  });
});
