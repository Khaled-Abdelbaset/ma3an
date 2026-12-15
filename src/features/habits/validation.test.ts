import { presetTitle, HABIT_PRESETS } from './presets';
import { hasErrors, normalizeDigits, parseTarget, targetFor, validateHabit } from './validation';

describe('validateHabit', () => {
  it('accepts a check habit without a target', () => {
    expect(hasErrors(validateHabit({ title: 'أذكار الصباح', kind: 'check', targetText: '' }))).toBe(
      false,
    );
  });

  it('rejects an empty or blank title', () => {
    for (const title of ['', '   ']) {
      expect(validateHabit({ title, kind: 'check', targetText: '' }).title).toBeDefined();
    }
  });

  it('rejects a title over 100 characters', () => {
    expect(
      validateHabit({ title: 'ا'.repeat(101), kind: 'check', targetText: '' }).title,
    ).toBeDefined();
    expect(
      validateHabit({ title: 'ا'.repeat(100), kind: 'check', targetText: '' }).title,
    ).toBeUndefined();
  });

  it('limits a counter target to whole numbers from 2 to 100,000', () => {
    const bad = ['', '0', '1', '100001', '1.5', '-5', 'abc', '١٠٠٠٠٠٠٠٠'];
    for (const targetText of bad) {
      expect(validateHabit({ title: 'x', kind: 'counter', targetText }).target).toBeDefined();
    }
    for (const targetText of ['2', '33', '100000', '١٠٠٠', '100,000']) {
      expect(validateHabit({ title: 'x', kind: 'counter', targetText }).target).toBeUndefined();
    }
  });

  it('ignores the target text for a check habit', () => {
    expect(validateHabit({ title: 'x', kind: 'check', targetText: 'zzz' }).target).toBeUndefined();
  });
});

describe('targets', () => {
  it('reads Arabic-Indic digits', () => {
    expect(normalizeDigits('٣٣')).toBe('33');
    expect(parseTarget('١٠٠٠')).toBe(1000);
    expect(parseTarget('')).toBeNull();
  });

  it('forces target 1 for check habits', () => {
    expect(targetFor('check', '500')).toBe(1);
    expect(targetFor('counter', '500')).toBe(500);
  });
});

describe('presets', () => {
  it('are valid counters with unique ids', () => {
    expect(new Set(HABIT_PRESETS.map((p) => p.id)).size).toBe(HABIT_PRESETS.length);
    for (const p of HABIT_PRESETS) {
      expect(
        hasErrors(
          validateHabit({
            title: presetTitle(p.id),
            kind: 'counter',
            targetText: String(p.target),
          }),
        ),
      ).toBe(false);
    }
  });
});
