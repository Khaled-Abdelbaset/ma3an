import { formatNumber } from './format';

describe('formatNumber', () => {
  it('renders Arabic-Indic digits', () => {
    expect(formatNumber(33)).toBe('٣٣');
    expect(formatNumber(0)).toBe('٠');
  });
});
