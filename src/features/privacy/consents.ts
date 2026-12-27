import type { Tables } from '@/types/database';

/**
 * The consent flags (MA3-172), in the order the privacy screen lists them. Each one is a column of
 * `profile_consents`, and each exists because a planned feature shows something about the person
 * to someone else. A new account starts with read receipts on (owner, 2026-12-27) and everything
 * else off; the database sets that. Here a missing row or value still reads as off.
 */
export const CONSENT_FLAGS = [
  'presence_visible',
  'read_receipts',
  // Shown as "mood in notifications": since MA3-322 it no longer applies to messages, whose
  // pushes never carry text. The column keeps its name for installed apps.
  'push_previews',
  'mood_sharing',
  'photo_sharing',
] as const;

export type ConsentFlag = (typeof CONSENT_FLAGS)[number];

export type Consents = Record<ConsentFlag, boolean>;

export const DEFAULT_CONSENTS: Consents = {
  presence_visible: false,
  read_receipts: false,
  push_previews: false,
  mood_sharing: false,
  photo_sharing: false,
};

/** The flags of a stored row; no row, or a missing value, means off. */
export function consentsFromRow(
  row: Partial<Tables<'profile_consents'>> | null | undefined,
): Consents {
  const out = { ...DEFAULT_CONSENTS };
  if (!row) return out;
  for (const flag of CONSENT_FLAGS) out[flag] = row[flag] === true;
  return out;
}

/** Switching read receipts off is asked about first, warmly; nothing else is. */
export function asksBeforeChange(flag: ConsentFlag, value: boolean): boolean {
  return flag === 'read_receipts' && !value;
}

export function isConsentFlag(value: unknown): value is ConsentFlag {
  return typeof value === 'string' && (CONSENT_FLAGS as readonly string[]).includes(value);
}
