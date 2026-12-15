/**
 * Design tokens for Ma3an: colors, fonts, spacing, radii, elevation and motion.
 * See docs/DESIGN.md for the reasoning and the contrast table.
 *
 * The first five color keys (text, background, backgroundElement, backgroundSelected,
 * textSecondary) are the original template names and stay so current screens keep working.
 */

import { Platform } from 'react-native';

export type ThemeColors = {
  // Original keys (kept)
  text: string;
  background: string;
  backgroundElement: string;
  backgroundSelected: string;
  textSecondary: string;
  // Surfaces and lines
  surface: string;
  border: string;
  overlay: string;
  // Brand
  primary: string;
  onPrimary: string;
  primarySoft: string;
  primaryText: string;
  accent: string;
  accentSoft: string;
  // Semantic
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  error: string;
  errorSoft: string;
  streak: string;
  streakSoft: string;
};

export const Colors = {
  light: {
    text: '#1B2421',
    background: '#FAF7F2',
    backgroundElement: '#F1ECE3',
    backgroundSelected: '#E6DFD2',
    textSecondary: '#556560',
    surface: '#FFFFFF',
    border: '#E2DACB',
    overlay: 'rgba(27, 36, 33, 0.45)',
    primary: '#0F6B5C',
    onPrimary: '#FFFFFF',
    primarySoft: '#DCEFE9',
    primaryText: '#0B5246',
    accent: '#8A5A00',
    accentSoft: '#F6E8C8',
    success: '#1E7A3C',
    successSoft: '#DDF1E3',
    warning: '#8F5400',
    warningSoft: '#FBEBCF',
    error: '#B3261E',
    errorSoft: '#FADEDB',
    streak: '#A34A00',
    streakSoft: '#FDE6D0',
  },
  dark: {
    text: '#EEF3F0',
    background: '#0D1412',
    backgroundElement: '#16201D',
    backgroundSelected: '#22302B',
    textSecondary: '#A3B2AC',
    surface: '#16201D',
    border: '#2A3A35',
    overlay: 'rgba(0, 0, 0, 0.6)',
    primary: '#4FC3A7',
    onPrimary: '#06241E',
    primarySoft: '#1C3B33',
    primaryText: '#8FE0CB',
    accent: '#E3B04B',
    accentSoft: '#3A2F14',
    success: '#5FD18A',
    successSoft: '#17331F',
    warning: '#F0B24A',
    warningSoft: '#3A2D12',
    error: '#FF8A80',
    errorSoft: '#401A18',
    streak: '#FF9A3D',
    streakSoft: '#40250F',
  },
} as const satisfies { light: ThemeColors; dark: ThemeColors };

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
});

/**
 * IBM Plex Sans Arabic (Arabic and Latin in one family). On Android a custom family is a
 * separate file per weight, so pick the family name instead of using fontWeight.
 * Loaded by `useBrandFonts()`; until then Android falls back to the system font.
 */
export const FontFamily = {
  regular: 'IBMPlexSansArabic_400Regular',
  medium: 'IBMPlexSansArabic_500Medium',
  semibold: 'IBMPlexSansArabic_600SemiBold',
  bold: 'IBMPlexSansArabic_700Bold',
} as const;

export type TextVariant =
  | 'display'
  | 'title'
  | 'heading'
  | 'body'
  | 'bodyStrong'
  | 'caption'
  | 'label';

/** Arabic needs taller line boxes than Latin, so line heights are about 1.5x. */
export const Typography: Record<
  TextVariant,
  { fontFamily: string; fontSize: number; lineHeight: number }
> = {
  display: { fontFamily: FontFamily.bold, fontSize: 32, lineHeight: 48 },
  title: { fontFamily: FontFamily.bold, fontSize: 24, lineHeight: 36 },
  heading: { fontFamily: FontFamily.semibold, fontSize: 18, lineHeight: 28 },
  body: { fontFamily: FontFamily.regular, fontSize: 16, lineHeight: 26 },
  bodyStrong: { fontFamily: FontFamily.medium, fontSize: 16, lineHeight: 26 },
  caption: { fontFamily: FontFamily.regular, fontSize: 14, lineHeight: 22 },
  label: { fontFamily: FontFamily.semibold, fontSize: 14, lineHeight: 20 },
};

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

/** Minimum touch target in dp (Material guideline, and our accessibility floor). */
export const MinTarget = 48;

export type ElevationLevel = 'none' | 'low' | 'mid' | 'high';

const ELEVATION = {
  none: { y: 0, blur: 0, opacity: 0, android: 0 },
  low: { y: 1, blur: 3, opacity: 0.06, android: 1 },
  mid: { y: 4, blur: 10, opacity: 0.09, android: 3 },
  high: { y: 8, blur: 20, opacity: 0.14, android: 8 },
} as const;

/** Shadow style for a level. In dark mode shadows vanish, so cards rely on borders instead. */
export function elevation(level: ElevationLevel, dark = false) {
  const e = ELEVATION[level];
  if (dark || level === 'none') return { elevation: 0 } as const;
  return {
    shadowColor: '#1B2421',
    shadowOffset: { width: 0, height: e.y },
    shadowOpacity: e.opacity,
    shadowRadius: e.blur,
    elevation: e.android,
  } as const;
}

/** Animation durations in ms. Keep motion short; respect reduced motion (see DESIGN.md). */
export const Motion = {
  fast: 120,
  base: 200,
  slow: 350,
  ring: 600,
} as const;

export const MaxContentWidth = 800;
