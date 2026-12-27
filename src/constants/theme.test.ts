import { NIGHT } from '@/features/secret/night';
import { contrastRatio, meetsAA } from '@/lib/contrast';

import { MoodColors, type MoodId } from './mood-colors';
import {
  Colors,
  FontFamily,
  MinTarget,
  Sizes,
  Spacing,
  Typography,
  TypographyLatin,
  hitSlopFor,
  typeStyle,
  type ThemeColor,
} from './theme';

const hexOnly = (v: string) => v.startsWith('#');

const TEXT_PAIRS: [ThemeColor, ThemeColor][] = [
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
  ['lilac', 'lilacSoft'],
  ['warning', 'surface'],
  ['warning', 'warningSoft'],
  ['error', 'surface'],
  ['error', 'errorSoft'],
  ['streak', 'surface'],
  ['streak', 'background'],
  ['streak', 'streakSoft'],
  // Couple-first palette (docs/DESIGN_BRIEF_COUPLE.md section 5.1)
  ['text', 'surfaceSoft'],
  ['textSecondary', 'surfaceSoft'],
  ['couple', 'surface'],
  ['couple', 'background'],
  ['couple', 'coupleSoft'],
  ['coupleText', 'coupleSoft'],
  ['text', 'coupleSoft'],
  ['text', 'blush'],
  ['textSecondary', 'blush'],
  ['onBlush', 'blush'],
  ['text', 'pill'],
  ['textSecondary', 'pill'],
  ['onHoney', 'honey'],
  ['group', 'surface'],
  ['group', 'groupSoft'],
  ['personal', 'surface'],
  ['personal', 'background'],
  ['personal', 'personalSoft'],
  ['text', 'groupSoft'],
  ['text', 'personalSoft'],
];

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
      it.each(TEXT_PAIRS)('%s on %s', (fg, bg) => {
        expect(hexOnly(c[fg])).toBe(true);
        expect(meetsAA(c[fg], c[bg])).toBe(true);
      });
    });
  }

  // MA3-10 (MO1): a mood replaces some colours; every text pair must still hold.
  describe.each(Object.keys(MoodColors) as MoodId[])('mood %s', (mood) => {
    for (const mode of ['light', 'dark'] as const) {
      const c = { ...Colors[mode], ...MoodColors[mood][mode] };

      it.each(TEXT_PAIRS)(`${mode}: %s on %s`, (fg, bg) => {
        expect(meetsAA(c[fg], c[bg])).toBe(true);
      });

      it(`${mode}: hairlines stay visible`, () => {
        expect(contrastRatio(c.border, c.background)).toBeGreaterThanOrEqual(1.2);
      });
    }
  });

  it('seen ticks are a visible blue on my bubble and under a sticker', () => {
    for (const mode of ['light', 'dark'] as const) {
      const c = Colors[mode];
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.seen.slice(i, i + 2), 16));
      expect(b).toBeGreaterThan(Math.max(r, g));
      for (const bg of [c.coupleSoft, c.background]) {
        expect(contrastRatio(c.seen, bg)).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('keeps old names as aliases of the new ones', () => {
    for (const mode of ['light', 'dark'] as const) {
      const c = Colors[mode];
      expect(c.backgroundElement).toBe(c.surfaceSoft);
      expect(c.accent).toBe(c.group);
      expect(c.accentSoft).toBe(c.groupSoft);
    }
  });

  it('hairlines are visible against the screen (not text, 1.2:1 is enough)', () => {
    for (const mode of ['light', 'dark'] as const) {
      expect(contrastRatio(Colors[mode].border, Colors[mode].background)).toBeGreaterThanOrEqual(
        1.2,
      );
    }
  });

  it('every typography variant uses a known font family and a >=1.4 line-height ratio', () => {
    const families = Object.values(FontFamily) as string[];
    for (const t of Object.values(Typography)) {
      expect(families).toContain(t.fontFamily);
      expect(t.lineHeight / t.fontSize).toBeGreaterThanOrEqual(1.4);
    }
  });

  it('uses the compact type scale: body 15 with 25 (Arabic) and 22 (Latin) lines', () => {
    expect(typeStyle('body', 'ar')).toMatchObject({ fontSize: 15, lineHeight: 25 });
    expect(typeStyle('body', 'en')).toMatchObject({ fontSize: 15, lineHeight: 22 });
    for (const v of Object.keys(Typography) as (keyof typeof Typography)[]) {
      expect(TypographyLatin[v].fontSize).toBe(Typography[v].fontSize);
      expect(TypographyLatin[v].lineHeight).toBeGreaterThanOrEqual(
        TypographyLatin[v].fontSize * 1.35,
      );
      expect(TypographyLatin[v].lineHeight).toBeLessThanOrEqual(Typography[v].lineHeight);
      expect(Typography[v].fontSize).toBeGreaterThanOrEqual(13);
    }
  });

  it('compact sizes keep a 48dp touch target through hitSlop', () => {
    expect(Sizes.button).toBe(40);
    expect(Sizes.habitRow).toBe(60);
    expect(Sizes.cardPadding).toBe(Spacing.snug);
    for (const size of [Sizes.button, Sizes.chip, Sizes.iconButton, Sizes.habitCheck]) {
      expect(size + 2 * hitSlopFor(size)).toBeGreaterThanOrEqual(MinTarget);
    }
    expect(hitSlopFor(60)).toBe(0);
  });
});

describe('envelope flap (V7-8)', () => {
  const themes = { light: Colors.light, dark: Colors.dark, night: NIGHT };

  it.each(Object.entries(themes))('stands out in the %s theme', (_, colors) => {
    // The envelope's body, then the screens and cards it is drawn on.
    for (const under of [colors.surface, colors.background]) {
      expect(contrastRatio(colors.coupleFlap, under)).toBeGreaterThanOrEqual(1.5);
    }
    // The wax seal sits on the flap.
    expect(contrastRatio(colors.couple, colors.coupleFlap)).toBeGreaterThanOrEqual(1.2);
  });

  it.each(['light', 'dark'] as const)('is not the colour of a %s card', (mode) => {
    const { coupleFlap, coupleSoft, primarySoft } = Colors[mode];
    for (const card of [coupleSoft, primarySoft]) {
      expect(contrastRatio(coupleFlap, card)).toBeGreaterThanOrEqual(1.5);
    }
  });
});
