import { at, blooms, buds, dayT, grass, PAGE, pathOutline, seeded, widthAt } from './geometry';
import type { SitItem } from '../types';

const item = (over: Partial<SitItem>): SitItem =>
  ({ id: 'i', slot: 'note', value: { category: 'good' }, ...over }) as SitItem;

const FROM = '2027-02-18';
const TO = '2027-03-18';

describe('the path', () => {
  it('runs from the bench to our feet, widening', () => {
    expect(at(0)).toEqual([214, 444]);
    expect(at(1)).toEqual([150, 900]);
    expect(widthAt(1)).toBeGreaterThan(widthAt(0.5));
    expect(pathOutline()).toMatch(/^M[\d. L-]+Z$/);
  });

  it('puts the first day near us and the day we sit by the bench', () => {
    expect(dayT(FROM, FROM, TO)).toBeCloseTo(0.93);
    expect(dayT(TO, FROM, TO)).toBeCloseTo(0.07);
    expect(dayT('2027-04-01', FROM, TO)).toBeCloseTo(0.07);
    expect(dayT(FROM, FROM, FROM)).toBeCloseTo(0.93);
  });

  it('blooms by what was added: a lantern for a moment, at most three a day', () => {
    const things = [
      item({ value: { category: 'moment' } }),
      item({ slot: 'face', value: { face: 'good' } }),
      item({ value: { category: 'bothered' } }),
      item({}),
    ];
    const out = blooms([{ day: '2027-03-01', items: things }], FROM, TO);
    expect(out.map((bloom) => bloom.kind)).toEqual(['lantern', 'face', 'bothered']);
    expect(out.every((b) => b.x >= 0 && b.x <= PAGE.width && b.y <= PAGE.height)).toBe(true);
  });

  it('keeps buds only for days still ahead', () => {
    expect(buds(TO, FROM, TO)).toEqual([]);
    expect(buds('2027-03-16', FROM, TO)).toHaveLength(2);
    expect(buds(FROM, FROM, TO)).toHaveLength(8);
  });

  it('draws the same grass every time', () => {
    expect(grass()).toEqual(grass());
    expect(seeded(3)()).toBe(seeded(3)());
  });
});
