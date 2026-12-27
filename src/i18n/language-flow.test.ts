import { memberCountLabel, spaceErrorMessage, spaceTypeLabel } from '@/features/spaces/logic';
import { validateSignUp } from '@/features/auth/validation';
import { sectionLabel } from '@/features/sections/logic';

import { setActiveLanguage } from './core';
import { restartMessage } from './restart';

afterEach(() => setActiveLanguage('ar'));

describe('feature helpers follow the language', () => {
  it('formats member counts with the right digits and words', () => {
    expect(memberCountLabel(2, 10)).toBe('٢ من ١٠ أشخاص');
    setActiveLanguage('en');
    expect(memberCountLabel(2, 10)).toBe('2 of 10 people');
    expect(memberCountLabel(1, 1)).toBe('1 person');
  });

  it('translates database errors and validation messages', () => {
    expect(spaceErrorMessage({ message: 'space_full' })).toBe('المساحة دي اتملت');
    setActiveLanguage('en');
    expect(spaceErrorMessage({ message: 'space_full' })).toBe('This space is full');
    expect(spaceErrorMessage({ message: 'who knows' })).toBe(
      'Something went wrong on our side. Try again in a moment.',
    );
    expect(validateSignUp({ name: 'A', email: 'a@b.co', password: '123' }).password).toBe(
      'Password must be at least 6 characters',
    );
  });

  it('shows the default section and space types in the app language', () => {
    expect(sectionLabel({ title: 'عام', is_default: true })).toBe('عام');
    expect(spaceTypeLabel('couple')).toBe('لينا إحنا الاتنين');
    setActiveLanguage('en');
    expect(sectionLabel({ title: 'عام', is_default: true })).toBe('General');
    expect(sectionLabel({ title: 'Mornings', is_default: false })).toBe('Mornings');
    expect(spaceTypeLabel('couple')).toBe('Just the two of us');
  });
});

describe('restart prompt', () => {
  it('is always in both languages', () => {
    expect(restartMessage()).toBe(
      'اقفل التطبيق وافتحه تاني عشان اللغة تتغيّر\nClose and reopen the app to apply',
    );
  });
});
