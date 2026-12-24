/**
 * MA3-10 (MO1): the colours a mood lays over the Room (docs/DESIGN_AND_ANIMATIONS.md §2). Only
 * grounds, lines and the couple accent change; text colours stay those of the theme, and
 * theme.test.ts checks every text pair on every palette. `custom` covers any status a person
 * wrote themselves.
 */
import type { ThemeColors } from './theme';

export type MoodId =
  | 'love'
  | 'miss_you'
  | 'happy'
  | 'sad'
  | 'angry'
  | 'waiting'
  | 'at_work'
  | 'studying'
  | 'sleeping'
  | 'custom';

export type MoodPalette = Pick<
  ThemeColors,
  | 'background'
  | 'surface'
  | 'surfaceSoft'
  | 'backgroundElement'
  | 'border'
  | 'couple'
  | 'coupleSoft'
  | 'coupleText'
  | 'blush'
  | 'onBlush'
  | 'pill'
>;

function palette(
  background: string,
  surface: string,
  soft: string,
  border: string,
  couple: string,
  coupleSoft: string,
  coupleText: string,
): MoodPalette {
  return {
    background,
    surface,
    surfaceSoft: soft,
    backgroundElement: soft,
    border,
    couple,
    coupleSoft,
    coupleText,
    // The chat wears the mood too.
    blush: coupleSoft,
    onBlush: coupleText,
    pill: surface,
  };
}

export const MoodColors: Record<MoodId, { light: MoodPalette; dark: MoodPalette }> = {
  // Deep red and pink
  love: {
    light: palette('#FDF0F2', '#FFF8F9', '#FAE3E8', '#EFC9D1', '#A8274A', '#F9D9E0', '#8C1D3B'),
    dark: palette('#1E0E12', '#2A151B', '#371C24', '#512A35', '#FF8FA6', '#4C1F2C', '#FFB0C0'),
  },
  // Rose and lavender
  miss_you: {
    light: palette('#F7F0FA', '#FDF9FF', '#EFE3F4', '#DCC9E6', '#7E3F8F', '#F3DDEB', '#6B2F7B'),
    dark: palette('#171019', '#211725', '#2C1F32', '#43304C', '#D7A6E8', '#3F2541', '#E6C2F2'),
  },
  // Warm yellow and orange
  happy: {
    light: palette('#FFF7E0', '#FFFCF0', '#FBEDC4', '#EBD594', '#8A4B00', '#FCE5B8', '#733E00'),
    dark: palette('#1B1405', '#261D09', '#32270E', '#4B3B16', '#F5C04E', '#443105', '#FFD57A'),
  },
  // Soft blue and grey, a little darker
  sad: {
    light: palette('#E9EFF5', '#F5F8FB', '#DCE5EF', '#C0CEDD', '#2F5C86', '#D5E2F0', '#244A6D'),
    dark: palette('#0B1017', '#121924', '#1A2330', '#2B394B', '#8FB8E0', '#1D3048', '#B4D2EF'),
  },
  // Deep orange and red
  angry: {
    light: palette('#FFF1EA', '#FFF9F6', '#FBE2D6', '#F0C6B1', '#A33A10', '#FADACA', '#86300C'),
    dark: palette('#1F0F08', '#2B160D', '#391E12', '#552D1B', '#FF9A6B', '#4C2210', '#FFB894'),
  },
  // Calm teal
  waiting: {
    light: palette('#EBF7F6', '#F7FDFC', '#D9EFED', '#B8DEDA', '#0A625F', '#D0EDEA', '#08504D'),
    dark: palette('#081615', '#0F201F', '#172B2A', '#254341', '#6FD0CA', '#123734', '#9BE4DF'),
  },
  // Neutral slate
  at_work: {
    light: palette('#F0F2F4', '#FAFBFC', '#E4E7EB', '#CDD2D9', '#465466', '#DEE3EA', '#384454'),
    dark: palette('#101215', '#181B20', '#22262D', '#353B45', '#A9B8CC', '#272F3B', '#C5D0DF'),
  },
  // Calm green
  studying: {
    light: palette('#EFF7ED', '#F9FDF8', '#E0EFDC', '#C3DEBC', '#2F6427', '#D9EDD3', '#26521F'),
    dark: palette('#0C150A', '#141F11', '#1D2A19', '#2D4127', '#94CE86', '#1F361A', '#B7E2AD'),
  },
  // Night navy
  sleeping: {
    light: palette('#EDEDF8', '#F8F8FE', '#E0E0F2', '#C6C6E4', '#3C3C8C', '#DADAF2', '#303074'),
    dark: palette('#090A17', '#101224', '#181B33', '#292D50', '#A6AEF5', '#1F2350', '#C4CAFF'),
  },
  // A status of their own words
  custom: {
    light: palette('#F9F3EF', '#FFFBF8', '#F2E6DE', '#E3CFC2', '#8A4632', '#F5DFD3', '#733826'),
    dark: palette('#17110E', '#221915', '#2D221D', '#45352D', '#E8A890', '#40281F', '#F5C3B0'),
  },
};
