import { authErrorMessage } from './errors';
import { hasErrors, normalizeEmail, validateSignIn, validateSignUp } from './validation';

describe('validateSignUp', () => {
  it('accepts a valid form', () => {
    const errors = validateSignUp({ name: 'خالد', email: 'a@b.co', password: '123456' });
    expect(hasErrors(errors)).toBe(false);
  });

  it('requires a name, even if only spaces', () => {
    expect(validateSignUp({ name: '  ', email: 'a@b.co', password: '123456' }).name).toBeDefined();
  });

  it('rejects passwords shorter than 6 characters', () => {
    expect(
      validateSignUp({ name: 'x', email: 'a@b.co', password: '12345' }).password,
    ).toBeDefined();
    expect(
      validateSignUp({ name: 'x', email: 'a@b.co', password: '123456' }).password,
    ).toBeUndefined();
  });

  it('rejects malformed emails', () => {
    for (const email of ['', 'abc', 'a@b', 'a b@c.com', '@c.com']) {
      expect(validateSignUp({ name: 'x', email, password: '123456' }).email).toBeDefined();
    }
  });
});

describe('validateSignIn', () => {
  it('requires email and password', () => {
    const errors = validateSignIn({ email: '', password: '' });
    expect(errors.email).toBeDefined();
    expect(errors.password).toBeDefined();
  });

  it('accepts any non-empty password', () => {
    expect(hasErrors(validateSignIn({ email: 'a@b.co', password: 'x' }))).toBe(false);
  });
});

describe('normalizeEmail', () => {
  it('trims and lowercases', () => {
    expect(normalizeEmail('  Khaled@Mail.COM ')).toBe('khaled@mail.com');
  });
});

describe('authErrorMessage', () => {
  it('maps wrong credentials', () => {
    expect(authErrorMessage({ code: 'invalid_credentials' })).toContain('غير صحيحة');
    expect(authErrorMessage({ message: 'Invalid login credentials' })).toContain('غير صحيحة');
  });

  it('maps duplicate email', () => {
    expect(authErrorMessage({ code: 'user_already_exists' })).toContain('مسجّل');
    expect(authErrorMessage({ message: 'User already registered' })).toContain('مسجّل');
  });

  it('maps network failures and falls back to a generic message', () => {
    expect(authErrorMessage({ message: 'Network request failed' })).toContain('الاتصال');
    expect(authErrorMessage({ message: 'something odd' })).toContain('غير متوقع');
  });
});
