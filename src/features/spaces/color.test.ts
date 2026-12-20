import { isHexColor, readableTextColor } from './appearance';
import { hexToHsv, hsvToHex } from './color';

describe('hsvToHex', () => {
  it('maps the primary colours', () => {
    expect(hsvToHex({ h: 0, s: 1, v: 1 })).toBe('#FF0000');
    expect(hsvToHex({ h: 120, s: 1, v: 1 })).toBe('#00FF00');
    expect(hsvToHex({ h: 240, s: 1, v: 1 })).toBe('#0000FF');
  });
  it('maps white, black and grey', () => {
    expect(hsvToHex({ h: 200, s: 0, v: 1 })).toBe('#FFFFFF');
    expect(hsvToHex({ h: 200, s: 0.7, v: 0 })).toBe('#000000');
    expect(hsvToHex({ h: 0, s: 0, v: 0.5 })).toBe('#808080');
  });
  it('wraps the hue and clamps out-of-range input', () => {
    expect(hsvToHex({ h: 360, s: 1, v: 1 })).toBe('#FF0000');
    expect(hsvToHex({ h: -120, s: 1, v: 1 })).toBe('#0000FF');
    expect(hsvToHex({ h: 0, s: 5, v: 9 })).toBe('#FF0000');
  });
  it('always produces a value the database check accepts', () => {
    for (let h = 0; h < 360; h += 17) {
      for (const s of [0, 0.3, 1]) {
        for (const v of [0, 0.4, 1]) expect(isHexColor(hsvToHex({ h, s, v }))).toBe(true);
      }
    }
  });
});

describe('hexToHsv', () => {
  it('round-trips swatches', () => {
    for (const hex of ['#F6E7C1', '#1F3A34', '#3B2A4A', '#FF8800', '#808080']) {
      expect(hsvToHex(hexToHsv(hex))).toBe(hex);
    }
  });
  it('reads black and white without dividing by zero', () => {
    expect(hexToHsv('#000000')).toEqual({ h: 0, s: 0, v: 0 });
    expect(hexToHsv('#FFFFFF')).toEqual({ h: 0, s: 0, v: 1 });
  });
});

describe('text stays readable on any picked colour (F17)', () => {
  it('chooses black on light colours and white on dark ones', () => {
    expect(readableTextColor(hsvToHex({ h: 50, s: 0.2, v: 1 }))).toBe('#000000');
    expect(readableTextColor(hsvToHex({ h: 240, s: 1, v: 0.4 }))).toBe('#FFFFFF');
  });
});
