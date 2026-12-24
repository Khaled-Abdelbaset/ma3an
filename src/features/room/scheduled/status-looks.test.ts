import { Colors } from '@/constants/theme';
import { getCatalogue } from '@/i18n/core';
import { meetsAA } from '@/lib/contrast';

import { STATUS_LOOKS } from './status-looks';

describe('scheduled status looks', () => {
  const looks = Object.values(STATUS_LOOKS);

  it('has a word in both languages for every status', () => {
    for (const { label } of looks) {
      expect(getCatalogue('ar')[label]).toBeTruthy();
      expect(getCatalogue('en')[label]).toBeTruthy();
    }
  });

  it('is readable in light and dark: the word on its chip, the message on the card', () => {
    for (const theme of [Colors.light, Colors.dark]) {
      for (const { color, fill } of looks) {
        expect(meetsAA(theme[color], theme.pill)).toBe(true);
        expect(meetsAA(theme.text, theme[fill])).toBe(true);
        expect(meetsAA(theme.textSecondary, theme[fill])).toBe(true);
      }
    }
  });
});
