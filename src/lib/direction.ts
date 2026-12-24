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
  'reply',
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

/**
 * The `flexDirection` that lays children out physically left to right in either app direction.
 * React Native turns `'row'` around in right-to-left, so a row that must not mirror (a number
 * line) asks for `'row-reverse'` there. Used for numeric steppers and for the hour : minute
 * fields: minus on the left and plus on the right, hour before minute, in Arabic and English
 * alike (rule in docs/DESIGN.md section 9).
 */
export function numberLineRow(isRTL: boolean): 'row' | 'row-reverse' {
  return isRTL ? 'row-reverse' : 'row';
}

/** Unicode left-to-right isolate and its closing mark. Invisible; they only fix the order. */
const LTR_ISOLATE = '\u2066';
const POP_ISOLATE = '\u2069';
/** The real minus sign, the same width as plus (a hyphen looks like a dash). */
const MINUS = '\u2212';

/**
 * A step written as a signed number ("+10", "−1"), with the digits of the app language from
 * `format`. Wrapped in a left-to-right isolate so the sign stays on the left of the digits in an
 * Arabic line too ("+١٠", not "١٠+"), the way phones show signed numbers and phone codes.
 */
export function signedStepLabel(delta: number, format: (n: number) => string): string {
  const sign = delta < 0 ? MINUS : '+';
  return `${LTR_ISOLATE}${sign}${format(Math.abs(delta))}${POP_ISOLATE}`;
}
