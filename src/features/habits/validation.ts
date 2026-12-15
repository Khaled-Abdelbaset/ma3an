import { t } from '@/i18n';

export type HabitKind = 'check' | 'counter';

export const TITLE_MAX = 100;
export const COUNTER_MIN = 2;
export const COUNTER_MAX = 100_000;

export type HabitInput = { title: string; kind: HabitKind; targetText: string };
export type HabitErrors = { title?: string; target?: string };

const ARABIC_INDIC = '٠١٢٣٤٥٦٧٨٩';
const EASTERN_ARABIC_INDIC = '۰۱۲۳۴۵۶۷۸۹';

/** Lets people type ٣٣ or 33: converts Arabic digits to Latin ones and drops spaces and separators. */
export function normalizeDigits(text: string): string {
  return text
    .replace(/[٠-٩]/g, (d) => String(ARABIC_INDIC.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(EASTERN_ARABIC_INDIC.indexOf(d)))
    .replace(/[\s,٬،]/g, '');
}

/** The target as a number, or null when it isn't a plain whole number. */
export function parseTarget(text: string): number | null {
  const clean = normalizeDigits(text);
  return /^\d{1,7}$/.test(clean) ? Number(clean) : null;
}

/** The target stored for a habit: a check habit always has 1 (database constraint). */
export function targetFor(kind: HabitKind, targetText: string): number | null {
  return kind === 'check' ? 1 : parseTarget(targetText);
}

export function validateHabit(input: HabitInput): HabitErrors {
  const errors: HabitErrors = {};
  const title = input.title.trim();
  if (title.length === 0) errors.title = t('habit.val.nameRequired');
  else if (title.length > TITLE_MAX) errors.title = t('habit.val.nameTooLong', { max: TITLE_MAX });

  if (input.kind === 'counter') {
    const target = parseTarget(input.targetText);
    if (target === null || target < COUNTER_MIN || target > COUNTER_MAX) {
      errors.target = t('habit.val.target', { min: COUNTER_MIN, max: COUNTER_MAX });
    }
  }
  return errors;
}

export function hasErrors(errors: HabitErrors): boolean {
  return Object.keys(errors).length > 0;
}
