/**
 * The board's own colours. The board is dark in the light and the dark theme, so it looks the
 * same on both phones, and nothing here comes from the theme.
 */
export const BOARD = {
  background: '#1C1530',
  panel: '#2B2143',
  line: '#4A3866',
  text: '#F5EEF8',
  muted: '#B9AFCD',
  accent: '#F28FB0',
  onAccent: '#2A0F19',
  selected: '#43305C',
  /** The stars of the night sky, and the dot that says something is new. */
  star: '#FFE2A8',
  fresh: '#FFD27A',
} as const;

/**
 * The fixed pen colours. Strokes drawn before the redesign store an index into this list (0 was
 * black, now a light ink): add colours at the end only.
 */
export const PEN_COLORS = ['#F5EEF8', '#F28FB0', '#FFB36B', '#7DDBA3', '#82C7F5', '#C3A6FF'];

/** The bar's dots, as entries of the list above: pink, cream, lilac, sky, honey. */
export const QUICK_COLORS = [1, 0, 5, 4, 2] as const;

/** Own colours kept in the row. */
export const MAX_SAVED_COLORS = 6;

/** `#RRGGBB` as the number the database stores. */
export function toRgb(hex: string): number {
  return parseInt(hex.slice(1), 16);
}

export function toHex(rgb: number): string {
  return `#${rgb.toString(16).padStart(6, '0').toUpperCase()}`;
}

/** The colour of a stroke: its own, else the palette entry an old stroke names. */
export function inkColor(stroke: { color: number; rgb: number | null }): string {
  return stroke.rgb !== null ? toHex(stroke.rgb) : (PEN_COLORS[stroke.color] ?? PEN_COLORS[0]);
}

/** Hue 0..360, saturation and value 0..1. */
export function hsvToHex(h: number, s: number, v: number): string {
  const channel = (n: number) => {
    const k = (n + h / 60) % 6;
    return Math.round(255 * v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1))));
  };
  return toHex((channel(5) << 16) | (channel(3) << 8) | channel(1));
}

/** A newly picked colour goes to the end of the row; the oldest makes room. */
export function addColor(saved: string[], hex: string): string[] {
  if (PEN_COLORS.includes(hex) || saved.includes(hex)) return saved;
  return [...saved, hex].slice(-MAX_SAVED_COLORS);
}

export function parseColors(raw: string | null): string[] {
  try {
    const list: unknown = JSON.parse(raw ?? '[]');
    if (!Array.isArray(list)) return [];
    return list
      .filter((c): c is string => typeof c === 'string' && /^#[0-9A-F]{6}$/.test(c))
      .slice(-MAX_SAVED_COLORS);
  } catch {
    return [];
  }
}
