export type Language = 'ar' | 'en';

export const LANGUAGES: readonly Language[] = ['ar', 'en'];
export const DEFAULT_LANGUAGE: Language = 'ar';

/** CLDR plural categories. Arabic uses all six, English only `one` and `other`. */
export type PluralForms = {
  zero?: string;
  one?: string;
  two?: string;
  few?: string;
  many?: string;
  other: string;
};

/** A message is a plain string or a set of plural forms chosen by the `count` parameter. */
export type MessageValue = string | PluralForms;

export type Params = Record<string, string | number>;
