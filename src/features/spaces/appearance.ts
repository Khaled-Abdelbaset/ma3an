/** F17: pure helpers for a space's background. No React, no network, so they are easy to test. */

export const BACKGROUND_COLORS = [
  '#F6E7C1', // sand
  '#D9EAD3', // mint
  '#CFE2F3', // sky
  '#EAD1DC', // rose
  '#E1D5F0', // lilac
  '#FFD9C0', // peach
  '#1F3A34', // deep green
  '#1E2A44', // night blue
  '#3B2A4A', // plum
  '#2B2B2B', // charcoal
] as const;

export const PHOTO_MAX_WIDTH = 1080;
export const PHOTO_QUALITY = 0.7;
export const PHOTO_BUCKET = 'space-backgrounds';

export function isHexColor(value: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(value);
}

/** WCAG relative luminance, 0 (black) to 1 (white). */
export function luminance(hex: string): number {
  const channel = (start: number) => {
    const c = parseInt(hex.slice(start, start + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** Black or white, whichever reads better on `hex` ("text stays readable on any background"). */
export function readableTextColor(hex: string): '#000000' | '#FFFFFF' {
  return luminance(hex) > 0.179 ? '#000000' : '#FFFFFF';
}

export type SpaceBackground =
  | { kind: 'none' }
  | { kind: 'color'; color: string; text: '#000000' | '#FFFFFF' }
  | { kind: 'photo'; path: string; text: '#FFFFFF' };

/** A photo wins over a color; text over a photo is always white on a dark scrim. */
export function resolveBackground(
  color: string | null | undefined,
  path: string | null | undefined,
): SpaceBackground {
  if (path) return { kind: 'photo', path, text: '#FFFFFF' };
  if (color && isHexColor(color)) return { kind: 'color', color, text: readableTextColor(color) };
  return { kind: 'none' };
}

/** Storage path `<space_id>/<timestamp>.jpg`; a new name each time so every phone refetches. */
export function backgroundPhotoPath(spaceId: string, now: number = Date.now()): string {
  return `${spaceId}/${now}.jpg`;
}

/** Width to resize to: never enlarge, never above `PHOTO_MAX_WIDTH`. */
export function targetPhotoWidth(width: number): number {
  return Math.min(width, PHOTO_MAX_WIDTH);
}
