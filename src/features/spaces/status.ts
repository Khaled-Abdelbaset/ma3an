/**
 * MA3-32: the space's custom status, a short line with an icon and a colour tone that replaces
 * the automatic streak text. Pure helpers (no React, no network). It never changes how the
 * streak is counted; it only decides which text the top of the space shows.
 */
import type { IconName } from '@/components/ui';

export const STATUS_MAX_LENGTH = 40;

/** Stored key -> MaterialCommunityIcons name. The keys are the ones the database allows. */
export const STATUS_ICONS = {
  flame: 'fire',
  heart: 'heart',
  star: 'star',
  sun: 'white-balance-sunny',
  moon: 'weather-night',
  leaf: 'leaf',
  trophy: 'trophy',
  coffee: 'coffee',
  ring: 'ring',
  house: 'home-heart',
  gift: 'gift',
  sparkles: 'shimmer',
} as const satisfies Record<string, IconName>;

export type StatusIcon = keyof typeof STATUS_ICONS;
export const STATUS_ICON_KEYS = Object.keys(STATUS_ICONS) as StatusIcon[];

/** Theme colour keys (each has a `...Soft` partner for the chip background). */
export const STATUS_TONES = {
  streak: { color: 'streak', soft: 'streakSoft' },
  couple: { color: 'couple', soft: 'coupleSoft' },
  primary: { color: 'primary', soft: 'primarySoft' },
  success: { color: 'success', soft: 'successSoft' },
  accent: { color: 'accent', soft: 'accentSoft' },
  personal: { color: 'personal', soft: 'personalSoft' },
} as const;

export type StatusTone = keyof typeof STATUS_TONES;
export const STATUS_TONE_KEYS = Object.keys(STATUS_TONES) as StatusTone[];
export const DEFAULT_TONE: StatusTone = 'streak';

export type SpaceStatus = { text: string; icon: StatusIcon; tone: StatusTone };

export function isStatusIcon(value: unknown): value is StatusIcon {
  return typeof value === 'string' && value in STATUS_ICONS;
}

export function isStatusTone(value: unknown): value is StatusTone {
  return typeof value === 'string' && value in STATUS_TONES;
}

/**
 * Reads the three nullable columns. Anything missing or unknown (a newer app wrote it) means
 * "no custom status", so the automatic streak shows.
 */
export function statusFromRow(row: {
  status_text: string | null;
  status_icon: string | null;
  status_tone: string | null;
}): SpaceStatus | null {
  const text = row.status_text?.trim() ?? '';
  if (!text || !isStatusIcon(row.status_icon)) return null;
  return {
    text,
    icon: row.status_icon,
    tone: isStatusTone(row.status_tone) ? row.status_tone : DEFAULT_TONE,
  };
}

export type StatusProblem = 'empty' | 'tooLong';

/** The problem with a status text, or undefined when it can be saved. */
export function validateStatusText(text: string): StatusProblem | undefined {
  const length = text.trim().length;
  if (length === 0) return 'empty';
  if (length > STATUS_MAX_LENGTH) return 'tooLong';
  return undefined;
}

/** What the streak chip shows: the custom status when there is one, else the automatic text. */
export function shownStreakLine(
  status: SpaceStatus | null,
): { kind: 'custom'; status: SpaceStatus } | { kind: 'auto' } {
  return status ? { kind: 'custom', status } : { kind: 'auto' };
}

/** True when saving would change nothing (so the Save button can stay quiet). */
export function sameStatus(a: SpaceStatus | null, b: SpaceStatus | null): boolean {
  if (a === null || b === null) return a === b;
  return a.text === b.text && a.icon === b.icon && a.tone === b.tone;
}
