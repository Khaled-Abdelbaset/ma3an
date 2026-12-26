/**
 * The chat's theme: one colour both partners share turns into every colour of the chat, in light
 * and dark. Only the hue and the strength of the picked colour are used; how light each part is
 * comes from here, then text colours are pushed until they pass AA. So any colour from the picker
 * stays readable (palette.test.ts goes round the whole wheel).
 */
import type { ThemeColors } from '@/constants/theme';
import { contrastRatio } from '@/lib/contrast';

/** The ready themes. Null (no theme) is the app's rose, which follows the mood. */
export const CHAT_PRESETS = {
  blue: '#1565C0',
  green: '#2E7D4F',
  lavender: '#7B52B0',
  sunset: '#C2570C',
  graphite: '#5A6673',
} as const;

export type ChatPresetId = keyof typeof CHAT_PRESETS;

const HEX = /^#[0-9A-F]{6}$/;

/** A stored or picked colour as `#RRGGBB`, or null for anything else. */
export function themeColor(value: string | null | undefined): string | null {
  const hex = value?.trim().toUpperCase() ?? '';
  return HEX.test(hex) ? hex : null;
}

function hueAndSaturation(hex: string): { h: number; s: number } {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) return { h: 0, s: 0 };
  const l = (max + min) / 2;
  const sixth = max === r ? (g - b) / d : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (sixth * 60 + 360) % 360, s: d / (1 - Math.abs(2 * l - 1)) };
}

/** Hue 0..360, saturation and lightness 0..1. */
function hsl(h: number, s: number, l: number): string {
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    const v = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(v * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`.toUpperCase();
}

/**
 * The colour of this hue at `start` lightness, moved darker (`step` < 0) or lighter until it
 * stands out enough from every one of `grounds`.
 */
function readable(h: number, s: number, start: number, step: number, grounds: string[]): string {
  let l = start;
  let color = hsl(h, s, l);
  while (l > 0 && l < 1 && grounds.some((ground) => contrastRatio(color, ground) < 4.5)) {
    l = Math.max(0, Math.min(1, l + step));
    color = hsl(h, s, l);
  }
  return color;
}

/** The colours a chat theme lays over the app's own, for one scheme. */
export function chatPalette(seed: string, scheme: 'light' | 'dark'): Partial<ThemeColors> {
  const { h, s } = hueAndSaturation(seed);
  const dark = scheme === 'dark';
  const at = (light: number, night: number) => (dark ? night : light);
  const ground = (strength: number, light: number, night: number) =>
    hsl(h, Math.min(s, 0.75) * strength, at(light, night));
  /** Away from the ground: darker words by day, lighter at night. */
  const step = at(-0.01, 0.01);

  const background = ground(0.7, 0.955, 0.075);
  const surface = ground(0.7, 0.98, 0.11);
  const surfaceSoft = ground(0.7, 0.92, 0.15);
  const selected = ground(0.7, 0.88, 0.21);
  const border = ground(0.6, 0.83, 0.25);
  const pill = dark ? ground(0.5, 1, 0.15) : '#FFFFFF';
  const blush = ground(1.1, 0.89, 0.23);
  const soft = ground(1, 0.91, 0.2);
  const grounds = [background, surface, surfaceSoft, selected, blush, soft, pill];

  const strong = readable(h, s * 0.9, at(0.4, 0.72), step, grounds);
  const onStrong = readable(h, s * 0.8, at(1, 0.12), -step, [strong]);
  const onSoft = readable(h, s, at(0.25, 0.84), step, [soft, blush]);
  const text = readable(h, s * 0.25, at(0.13, 0.94), step, grounds);
  const textSecondary = readable(h, s * 0.15, at(0.34, 0.72), step, grounds);

  return {
    background,
    surface,
    surfaceSoft,
    backgroundElement: surfaceSoft,
    backgroundSelected: selected,
    border,
    pill,
    blush,
    onBlush: onSoft,
    primary: strong,
    onPrimary: onStrong,
    primarySoft: soft,
    primaryText: onSoft,
    // The chat draws its accents with the couple colours, so they follow the theme too.
    couple: strong,
    coupleSoft: soft,
    coupleText: onSoft,
    text,
    textSecondary,
    // Ticks and links stay the blue people know, moved only as far as the bubble needs.
    seen: readable(212, 0.9, at(0.42, 0.7), step, grounds),
    error: readable(3, 0.75, at(0.4, 0.77), step, grounds),
  };
}
