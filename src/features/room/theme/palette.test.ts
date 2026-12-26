import { Colors, type ThemeColor } from '@/constants/theme';
import { meetsAA } from '@/lib/contrast';

import { CHAT_PRESETS, chatPalette, themeColor } from './palette';

const GROUNDS: ThemeColor[] = [
  'background',
  'surface',
  'surfaceSoft',
  'backgroundSelected',
  'pill',
  'blush',
  'primarySoft',
  'coupleSoft',
];

/** Words drawn on any of the grounds. */
const ON_GROUNDS: ThemeColor[] = ['text', 'textSecondary', 'couple', 'primary', 'seen', 'error'];

const PAIRS: [ThemeColor, ThemeColor][] = [
  ...ON_GROUNDS.flatMap((fg) => GROUNDS.map((bg): [ThemeColor, ThemeColor] => [fg, bg])),
  ['onBlush', 'blush'],
  ['coupleText', 'coupleSoft'],
  ['primaryText', 'primarySoft'],
  ['onPrimary', 'primary'],
  ['onPrimary', 'couple'],
];

function failures(seed: string, scheme: 'light' | 'dark'): string[] {
  const colors = { ...Colors[scheme], ...chatPalette(seed, scheme) };
  return PAIRS.filter(([fg, bg]) => !meetsAA(colors[fg], colors[bg])).map(
    ([fg, bg]) => `${seed} ${scheme} ${fg} on ${bg}`,
  );
}

/** The whole colour wheel, strong and pale, plus the extremes a picker can give. */
function seeds(): string[] {
  const steps = ['00', '40', '80', 'C0', 'FF'];
  return steps.flatMap((r) => steps.flatMap((g) => steps.map((b) => `#${r}${g}${b}`)));
}

describe('chat theme palette', () => {
  it.each(['light', 'dark'] as const)('keeps every colour readable in %s', (scheme) => {
    expect(seeds().flatMap((seed) => failures(seed, scheme))).toEqual([]);
  });

  it.each(Object.entries(CHAT_PRESETS))('keeps the %s theme readable', (_name, seed) => {
    expect([...failures(seed, 'light'), ...failures(seed, 'dark')]).toEqual([]);
  });

  it('follows the hue of the colour', () => {
    const blue = chatPalette(CHAT_PRESETS.blue, 'light');
    const green = chatPalette(CHAT_PRESETS.green, 'light');
    expect(blue.background).not.toBe(green.background);
    expect(blue.blush).not.toBe(green.blush);
  });

  it('reads only a full hex colour', () => {
    expect(themeColor(' #1565c0 ')).toBe('#1565C0');
    expect(themeColor('#FFF')).toBeNull();
    expect(themeColor('blue')).toBeNull();
    expect(themeColor(null)).toBeNull();
  });
});
