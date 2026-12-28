/**
 * Design tokens for Ma3an: colors, fonts, sizes, spacing, radii, elevation and motion.
 * See docs/DESIGN.md for the reasoning and the contrast table.
 *
 * The first five color keys (text, background, backgroundElement, backgroundSelected,
 * textSecondary) are the original template names and stay so current screens keep working.
 * `accent` / `accentSoft` stay too and equal `group` / `groupSoft` (gold).
 */

export type ThemeColors = {
  // Original keys (kept)
  text: string;
  background: string;
  /** Same value as `surfaceSoft` (the brief renamed it). Chips, soft tiles. */
  backgroundElement: string;
  backgroundSelected: string;
  textSecondary: string;
  // Surfaces and lines
  surface: string;
  surfaceSoft: string;
  border: string;
  overlay: string;
  // Brand
  primary: string;
  onPrimary: string;
  primarySoft: string;
  primaryText: string;
  /** The two "seen" ticks of a chat message: the blue people know from other chat apps. */
  seen: string;
  /** Gold. Same values as `group` / `groupSoft`. */
  accent: string;
  accentSoft: string;
  // Space-type accents (docs/DESIGN.md, "Space types")
  couple: string;
  coupleSoft: string;
  coupleText: string;

  /** The chat's soft rose (plum in dark): my bubble and the action bubbles (MA3-322). */
  blush: string;
  onBlush: string;
  /** White (plum in dark): the partner's bubble and the floating reaction row. */
  pill: string;
  /** Gold, only for the little sounds, so they are never taken for voice notes. */
  honey: string;
  onHoney: string;
  group: string;
  groupSoft: string;
  personal: string;
  personalSoft: string;
  // Semantic
  /** "Delivered" on a scheduled message. */
  lilac: string;
  lilacSoft: string;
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
    text: '#2B211B',
    background: '#FBF6EF',
    backgroundElement: '#F4ECE1',
    backgroundSelected: '#EADFD0',
    textSecondary: '#64564D',
    surface: '#FFFDF9',
    surfaceSoft: '#F4ECE1',
    border: '#E6DACB',
    overlay: 'rgba(43, 33, 27, 0.45)',
    primary: '#0F6B5C',
    onPrimary: '#FFFFFF',
    primarySoft: '#DDEFE9',
    primaryText: '#0B5246',
    seen: '#0B6BCB',
    accent: '#8A5A00',
    accentSoft: '#F6E8C8',
    couple: '#A63D4F',
    coupleSoft: '#F8E2E0',
    coupleText: '#8C2F40',

    blush: '#F9E0E6',
    onBlush: '#8C2F40',
    pill: '#FFFFFF',
    honey: '#F2B441',
    onHoney: '#3B2600',
    group: '#8A5A00',
    groupSoft: '#F6E8C8',
    personal: '#2F6B8A',
    personalSoft: '#DEEBF2',
    lilac: '#6B3FA0',
    lilacSoft: '#EEE4F8',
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
    text: '#F5EDE5',
    background: '#15110F',
    backgroundElement: '#2A2320',
    backgroundSelected: '#352C27',
    textSecondary: '#BDAEA2',
    surface: '#201A17',
    surfaceSoft: '#2A2320',
    border: '#3A312C',
    overlay: 'rgba(0, 0, 0, 0.6)',
    primary: '#4FC3A7',
    onPrimary: '#06241E',
    primarySoft: '#1C3B33',
    primaryText: '#8FE0CB',
    seen: '#64B5FF',
    accent: '#E3B04B',
    accentSoft: '#3A2F14',
    couple: '#F28C9B',
    coupleSoft: '#3E2328',
    coupleText: '#F7A8B3',

    blush: '#432543',
    onBlush: '#F6CDEB',
    pill: '#2F2032',
    honey: '#6E4604',
    onHoney: '#FFECC7',
    group: '#E3B04B',
    groupSoft: '#3A2F14',
    personal: '#7FC0E0',
    personalSoft: '#1B3140',
    lilac: '#C9A7F0',
    lilacSoft: '#33264A',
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

/**
 * The warm evening look (docs/REDESIGN.md): a deep plum with candle-gold and rose glows, or warm
 * cream in the light theme. Used by the components in `components/ui` that draw it, never by the
 * chat. Text on the background and the cards is the theme's `text` / `textSecondary`.
 */
export const WarmColors = {
  light: {
    backgroundTop: '#F8EEDF',
    backgroundBottom: '#F3E1D3',
    goldGlow: '#F2B441',
    roseGlow: '#E0718C',
    glowOpacity: 0.3,
    card: 'rgba(255, 248, 235, 0.72)',
    cardSelected: 'rgba(224, 113, 140, 0.24)',
    /** `card` as it looks over the background, for contrast checks. */
    cardSolid: '#FCF5E8',
    iconDisc: 'rgba(224, 113, 140, 0.18)',
    accent: '#8C2F40',
    buttonTop: '#B8455F',
    buttonBottom: '#9E3350',
    onButton: '#FFF3E8',
    paper: '#FFF6E2',
    ink: '#3A2418',
    inkMuted: '#7A604C',
    heart: '#C9526E',
  },
  dark: {
    backgroundTop: '#2B1536',
    backgroundBottom: '#180B22',
    goldGlow: '#F5BE5C',
    roseGlow: '#E8628A',
    glowOpacity: 0.26,
    card: 'rgba(255, 224, 236, 0.08)',
    cardSelected: 'rgba(240, 130, 160, 0.24)',
    cardSolid: '#3A2545',
    iconDisc: 'rgba(245, 190, 92, 0.16)',
    accent: '#F7B4C4',
    buttonTop: '#F59BB0',
    buttonBottom: '#E8728F',
    onButton: '#3A0F1E',
    paper: '#F1E2C6',
    ink: '#3A2418',
    inkMuted: '#6E5543',
    heart: '#F28FB0',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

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
  /** Lemonada, soft and handwritten in Arabic and Latin. Only for the Room's name. */
  love: 'Lemonada_500Medium',
} as const;

export type TextVariant =
  'display' | 'title' | 'heading' | 'body' | 'bodyStrong' | 'caption' | 'label';

export type TypeStyle = { fontFamily: string; fontSize: number; lineHeight: number };

/** Arabic needs taller line boxes than Latin (about 1.6x), so this is the default scale. */
export const Typography: Record<TextVariant, TypeStyle> = {
  display: { fontFamily: FontFamily.bold, fontSize: 28, lineHeight: 44 },
  title: { fontFamily: FontFamily.bold, fontSize: 22, lineHeight: 34 },
  heading: { fontFamily: FontFamily.semibold, fontSize: 17, lineHeight: 28 },
  body: { fontFamily: FontFamily.regular, fontSize: 15, lineHeight: 25 },
  bodyStrong: { fontFamily: FontFamily.medium, fontSize: 15, lineHeight: 25 },
  caption: { fontFamily: FontFamily.regular, fontSize: 13, lineHeight: 22 },
  label: { fontFamily: FontFamily.semibold, fontSize: 13, lineHeight: 20 },
};

/** Same sizes with tighter line boxes for Latin text (English), about 1.4x. */
export const TypographyLatin: Record<TextVariant, TypeStyle> = {
  display: { ...Typography.display, lineHeight: 38 },
  title: { ...Typography.title, lineHeight: 30 },
  heading: { ...Typography.heading, lineHeight: 24 },
  body: { ...Typography.body, lineHeight: 22 },
  bodyStrong: { ...Typography.bodyStrong, lineHeight: 22 },
  caption: { ...Typography.caption, lineHeight: 18 },
  label: { ...Typography.label, lineHeight: 18 },
};

/** The type style of a variant for a language. */
export function typeStyle(variant: TextVariant, language: 'ar' | 'en'): TypeStyle {
  return (language === 'ar' ? Typography : TypographyLatin)[variant];
}

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  /** 12: card padding, the compact step. */
  snug: 12,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  /** Habit rows. */
  row: 14,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

/** Minimum touch target in dp (Material guideline, and our accessibility floor). */
export const MinTarget = 48;

/**
 * The compact size scale. Visible sizes are small; anything under MinTarget gets
 * `hitSlopFor(size)` so the touch area stays 48dp.
 */
export const Sizes = {
  button: 40,
  buttonPrimary: 48,
  chip: 32,
  iconButton: 40,
  field: 48,
  habitRow: 60,
  habitCheck: 40,
  partnerAvatar: 28,
  spaceRow: 56,
  personalRow: 48,
  coupleTile: 72,
  topBar: 56,
  dayCircle: 36,
  cardPadding: 12,
  sheetPadding: 16,
  sectionGap: 16,
  rowGap: 8,
} as const;

/** `hitSlop` that grows a control of `size` dp to the 48dp minimum target. */
export function hitSlopFor(size: number): number {
  return Math.max(0, (MinTarget - size) / 2);
}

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
    shadowColor: '#2B211B',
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
