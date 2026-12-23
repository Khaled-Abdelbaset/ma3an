import {
  addColor,
  hsvToHex,
  inkColor,
  MAX_SAVED_COLORS,
  parseColors,
  PEN_COLORS,
  toRgb,
} from './palette';

describe('inkColor', () => {
  it('shows old black ink as a light colour', () => {
    expect(inkColor({ color: 0, rgb: null })).toBe(PEN_COLORS[0]);
  });
  it('uses the stroke’s own colour when it has one, black included', () => {
    expect(inkColor({ color: 3, rgb: 0 })).toBe('#000000');
    expect(inkColor({ color: 0, rgb: toRgb('#12ABEF') })).toBe('#12ABEF');
  });
});

describe('hsvToHex', () => {
  it('turns the picker position into a colour', () => {
    expect(hsvToHex(0, 1, 1)).toBe('#FF0000');
    expect(hsvToHex(120, 1, 1)).toBe('#00FF00');
    expect(hsvToHex(240, 1, 1)).toBe('#0000FF');
    expect(hsvToHex(200, 0, 1)).toBe('#FFFFFF');
    expect(hsvToHex(200, 1, 0)).toBe('#000000');
  });
});

describe('saved colours', () => {
  it('keeps each once, the newest ones, and none of the fixed ones', () => {
    let saved: string[] = [];
    for (let i = 0; i <= MAX_SAVED_COLORS; i++) saved = addColor(saved, `#00000${i}`);
    expect(saved).toHaveLength(MAX_SAVED_COLORS);
    expect(saved[0]).toBe('#000001');
    expect(addColor(saved, '#000001')).toBe(saved);
    expect(addColor(saved, PEN_COLORS[1])).toBe(saved);
  });
  it('ignores anything else found on the phone', () => {
    expect(parseColors('["#ABCDEF","red",5]')).toEqual(['#ABCDEF']);
    expect(parseColors('{')).toEqual([]);
    expect(parseColors(null)).toEqual([]);
  });
});
