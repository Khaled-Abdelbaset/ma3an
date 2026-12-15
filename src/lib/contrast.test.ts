import { contrastRatio, meetsAA, parseHex } from './contrast';

describe('contrast', () => {
  it('parses hex', () => {
    expect(parseHex('#0F6B5C')).toEqual([15, 107, 92]);
    expect(() => parseHex('red')).toThrow();
  });

  it('matches the WCAG reference values', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
    expect(contrastRatio('#777777', '#FFFFFF')).toBeCloseTo(4.48, 1);
  });

  it('applies the AA thresholds', () => {
    expect(meetsAA('#777777', '#FFFFFF')).toBe(false);
    expect(meetsAA('#777777', '#FFFFFF', true)).toBe(true);
  });
});
