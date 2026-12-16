/**
 * Pure helpers for right-to-left layouts. They do not import React Native so they can be
 * tested without a device; the components read `I18nManager.isRTL` and pass it in.
 */

/**
 * Icons whose shape points along the reading direction (an arrow, a curved "undo" arrow).
 * In right-to-left they are flipped horizontally. Icons that carry no direction (plus, check,
 * trash, chevron-up/down, the Google logo...) are never in this set.
 */
const MIRRORED_ICONS: ReadonlySet<string> = new Set([
  'arrow-left',
  'arrow-right',
  'chevron-left',
  'chevron-right',
  'undo',
  'redo',
  'logout',
  'login',
  'send',
]);

export function isMirroredIcon(name: string): boolean {
  return MIRRORED_ICONS.has(name);
}

export type InputDirectionProps = {
  keyboardType?: string;
  secureTextEntry?: boolean;
  textContentType?: string;
};

const LATIN_KEYBOARDS: ReadonlySet<string> = new Set(['email-address', 'url', 'visible-password']);

/**
 * True for fields that hold Latin text whatever the app language is (email, password, URL).
 * They are typed left-to-right, but the text must still start at the start edge so it lines
 * up with the label, so callers pair this with `writingDirection: 'ltr'` and
 * `textAlign: START_ALIGN`.
 */
export function isLatinInput({
  keyboardType,
  secureTextEntry,
  textContentType,
}: InputDirectionProps): boolean {
  if (secureTextEntry) return true;
  if (keyboardType && LATIN_KEYBOARDS.has(keyboardType)) return true;
  return textContentType === 'emailAddress' || textContentType === 'password';
}
