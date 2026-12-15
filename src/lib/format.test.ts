import { setActiveLanguage } from '@/i18n/core';

import { formatNumber } from './format';

afterEach(() => setActiveLanguage('ar'));

describe('formatNumber', () => {
  it('renders Arabic-Indic digits in Arabic', () => {
    expect(formatNumber(33)).toBe('٣٣');
    expect(formatNumber(0)).toBe('٠');
  });

  it('renders Latin digits with grouping in English', () => {
    setActiveLanguage('en');
    expect(formatNumber(33)).toBe('33');
    expect(formatNumber(100000)).toBe('100,000');
  });
});
