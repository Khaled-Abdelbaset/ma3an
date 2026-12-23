import { isLatinInput, isMirroredIcon, numberLineRow, signedStepLabel } from './direction';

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

describe('numberLineRow', () => {
  it('keeps a plain row in left-to-right', () => {
    expect(numberLineRow(false)).toBe('row');
  });

  it('reverses the row in right-to-left so minus stays on the left and plus on the right', () => {
    expect(numberLineRow(true)).toBe('row-reverse');
  });
});

describe('signedStepLabel', () => {
  const latin = (n: number) => String(n);
  const arabic = (n: number) => n.toLocaleString('ar-EG');

  it('puts the sign before the digits inside a left-to-right isolate', () => {
    expect(signedStepLabel(10, latin)).toBe('\u2066+10\u2069');
    expect(signedStepLabel(-1, latin)).toBe('\u2066\u22121\u2069');
  });

  it('uses the digits of the formatter it is given', () => {
    expect(signedStepLabel(100, arabic)).toBe('\u2066+١٠٠\u2069');
    expect(signedStepLabel(-1, arabic)).toBe('\u2066\u2212١\u2069');
  });
});
