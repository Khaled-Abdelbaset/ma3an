import { isLatinInput, isMirroredIcon } from './direction';

describe('isMirroredIcon', () => {
  it('flips icons that point along the reading direction', () => {
    for (const name of ['arrow-left', 'arrow-right', 'undo', 'logout', 'chevron-right']) {
      expect(isMirroredIcon(name)).toBe(true);
    }
  });

  it('keeps symmetric and vertical icons as they are', () => {
    for (const name of [
      'plus',
      'check',
      'chevron-up',
      'chevron-down',
      'google',
      'trash-can-outline',
    ]) {
      expect(isMirroredIcon(name)).toBe(false);
    }
  });
});

describe('isLatinInput', () => {
  it('is true for email, url and password fields', () => {
    expect(isLatinInput({ keyboardType: 'email-address' })).toBe(true);
    expect(isLatinInput({ keyboardType: 'url' })).toBe(true);
    expect(isLatinInput({ secureTextEntry: true })).toBe(true);
    expect(isLatinInput({ textContentType: 'emailAddress' })).toBe(true);
  });

  it('is false for ordinary text and numbers', () => {
    expect(isLatinInput({})).toBe(false);
    expect(isLatinInput({ keyboardType: 'default' })).toBe(false);
    expect(isLatinInput({ keyboardType: 'number-pad' })).toBe(false);
  });
});
