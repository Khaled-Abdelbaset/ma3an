import { getCatalogue, pluralCategory, setActiveLanguage, t, translate } from './core';
import { detectDeviceLanguage } from './device-language';
import type { MessageValue } from './types';

afterEach(() => setActiveLanguage('ar'));

describe('catalogues', () => {
  const arKeys = Object.keys(getCatalogue('ar')).sort();
  const enKeys = Object.keys(getCatalogue('en')).sort();

  it('have exactly the same keys in Arabic and English', () => {
    expect(enKeys).toEqual(arKeys);
  });

  it('use the same {placeholders} in both languages for every plural form', () => {
    const slots = (value: MessageValue) =>
      (typeof value === 'string' ? [value] : Object.values(value))
        .flatMap((text) => text.match(/\{\w+\}/g) ?? [])
        .filter((slot) => slot !== '{count}');
    for (const key of arKeys) {
      const arValue = getCatalogue('ar')[key as keyof ReturnType<typeof getCatalogue>];
      const enValue = getCatalogue('en')[key as keyof ReturnType<typeof getCatalogue>];
      expect([...new Set(slots(enValue))].sort()).toEqual([...new Set(slots(arValue))].sort());
    }
  });

  it('have a non-empty text for every key, and plural objects have `other`', () => {
    for (const language of ['ar', 'en'] as const) {
      for (const [key, value] of Object.entries(getCatalogue(language))) {
        const forms = typeof value === 'string' ? { other: value } : value;
        expect(forms.other.length).toBeGreaterThan(0);
        for (const text of Object.values(forms)) expect(text.trim()).not.toBe('');
        expect(key).toMatch(/^[\w.-]+$/);
      }
    }
  });

  it('English has no Arabic letters except the language name', () => {
    for (const [key, value] of Object.entries(getCatalogue('en'))) {
      if (key === 'language.ar') continue;
      const forms = typeof value === 'string' ? [value] : Object.values(value);
      for (const text of forms) expect(text).not.toMatch(/[؀-ۿ]/);
    }
  });
});

describe('translate', () => {
  it('interpolates {params} and leaves unknown slots visible', () => {
    expect(translate('en', 'habitCard.editLabel', { title: 'Walk' })).toBe('Edit Walk');
    expect(translate('en', 'habitCard.editLabel')).toBe('Edit {title}');
  });

  it('formats number params per language', () => {
    expect(translate('ar', 'today.together', { done: 3, total: 10 })).toBe(
      '٣ من ١٠ مع بعض النهارده',
    );
    expect(translate('en', 'today.together', { done: 3, total: 10 })).toBe(
      '3 of 10 together today',
    );
    expect(translate('en', 'space.members.count', { count: 2, max: 1000 })).toBe(
      '2 of 1,000 people',
    );
  });

  it('keeps string params as they are', () => {
    expect(translate('ar', 'misbaha.outOf', { target: 1 })).toBe('من ١');
    expect(translate('en', 'invite.codeLabel', { code: 'AB12CD' })).toBe('Invite code AB12CD');
  });

  it('t() uses the active language and defaults to Arabic', () => {
    expect(t('common.cancel')).toBe('إلغاء');
    setActiveLanguage('en');
    expect(t('common.cancel')).toBe('Cancel');
  });
});

describe('plurals', () => {
  it('follows the English rule', () => {
    expect(pluralCategory('en', 1)).toBe('one');
    expect(pluralCategory('en', 0)).toBe('other');
    expect(pluralCategory('en', 2)).toBe('other');
    expect(translate('en', 'streak.days', { count: 1 })).toBe('1 day');
    expect(translate('en', 'streak.days', { count: 5 })).toBe('5 days');
    expect(translate('en', 'streak.days', { count: 0 })).toBe('0 days');
  });

  it('follows the six Arabic categories', () => {
    expect(pluralCategory('ar', 0)).toBe('zero');
    expect(pluralCategory('ar', 1)).toBe('one');
    expect(pluralCategory('ar', 2)).toBe('two');
    expect(pluralCategory('ar', 3)).toBe('few');
    expect(pluralCategory('ar', 10)).toBe('few');
    expect(pluralCategory('ar', 11)).toBe('many');
    expect(pluralCategory('ar', 99)).toBe('many');
    expect(pluralCategory('ar', 100)).toBe('other');
    expect(pluralCategory('ar', 102)).toBe('other');
    expect(pluralCategory('ar', 103)).toBe('few');
    expect(pluralCategory('ar', 111)).toBe('many');
  });

  it('picks the Arabic form and writes the count in Arabic digits', () => {
    expect(translate('ar', 'streak.days', { count: 1 })).toBe('يوم واحد');
    expect(translate('ar', 'streak.days', { count: 2 })).toBe('يومين');
    expect(translate('ar', 'streak.days', { count: 5 })).toBe('٥ أيام');
    expect(translate('ar', 'streak.days', { count: 12 })).toBe('١٢ يوم');
    expect(translate('ar', 'streak.days', { count: 100 })).toBe('١٠٠ يوم');
    expect(translate('ar', 'sections.habitsIn', { count: 2 })).toContain('عادتين');
  });
});

describe('detectDeviceLanguage', () => {
  const original = Intl.DateTimeFormat;
  afterEach(() => {
    Intl.DateTimeFormat = original;
  });
  function mockLocale(locale: string) {
    Intl.DateTimeFormat = (() => ({
      resolvedOptions: () => ({ locale }),
    })) as unknown as typeof Intl.DateTimeFormat;
  }

  it('is English only for English phones and Arabic for everything else', () => {
    mockLocale('en-US');
    expect(detectDeviceLanguage()).toBe('en');
    mockLocale('ar-EG');
    expect(detectDeviceLanguage()).toBe('ar');
    mockLocale('fr-FR');
    expect(detectDeviceLanguage()).toBe('ar');
  });
});
