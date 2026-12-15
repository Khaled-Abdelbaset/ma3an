import { meetsAA } from '@/lib/contrast';

import { Colors, FontFamily, Typography } from './theme';

const hexOnly = (v: string) => v.startsWith('#');

describe('theme tokens', () => {
  it('light and dark define the same keys', () => {
    expect(Object.keys(Colors.dark).sort()).toEqual(Object.keys(Colors.light).sort());
  });

  it('keeps the original template keys so existing screens work', () => {
    for (const k of [
      'text',
      'background',
      'backgroundElement',
      'backgroundSelected',
      'textSecondary',
    ]) {
      expect(Colors.light).toHaveProperty(k);
      expect(Colors.dark).toHaveProperty(k);
    }
  });

  for (const mode of ['light', 'dark'] as const) {
    describe(`${mode} text contrast (AA 4.5:1)`, () => {
      const c = Colors[mode];
      const pairs: [keyof typeof c, keyof typeof c][] = [
        ['text', 'background'],
        ['text', 'surface'],
        ['text', 'backgroundElement'],
        ['textSecondary', 'background'],
        ['textSecondary', 'surface'],
        ['onPrimary', 'primary'],
        ['primary', 'background'],
        ['primary', 'surface'],
        ['primaryText', 'primarySoft'],
        ['text', 'primarySoft'],
        ['accent', 'surface'],
        ['accent', 'accentSoft'],
        ['success', 'surface'],
        ['success', 'successSoft'],
        ['warning', 'surface'],
        ['warning', 'warningSoft'],
        ['error', 'surface'],
        ['error', 'errorSoft'],
        ['streak', 'surface'],
        ['streak', 'background'],
        ['streak', 'streakSoft'],
      ];
      it.each(pairs)('%s on %s', (fg, bg) => {
        expect(hexOnly(c[fg])).toBe(true);
        expect(meetsAA(c[fg], c[bg])).toBe(true);
      });
    });
  }

  it('every typography variant uses a known font family and a >=1.4 line-height ratio', () => {
    const families = Object.values(FontFamily) as string[];
    for (const t of Object.values(Typography)) {
      expect(families).toContain(t.fontFamily);
      expect(t.lineHeight / t.fontSize).toBeGreaterThanOrEqual(1.4);
    }
  });
});
