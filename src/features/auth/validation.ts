export const MIN_PASSWORD_LENGTH = 6;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type AuthFieldErrors = Partial<Record<'name' | 'email' | 'password', string>>;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateSignIn(input: { email: string; password: string }): AuthFieldErrors {
  const errors: AuthFieldErrors = {};
  if (!EMAIL_PATTERN.test(normalizeEmail(input.email))) {
    errors.email = 'اكتب بريدًا إلكترونيًا صحيحًا';
  }
  if (input.password.length === 0) {
    errors.password = 'اكتب كلمة المرور';
  }
  return errors;
}

export function validateSignUp(input: {
  name: string;
  email: string;
  password: string;
}): AuthFieldErrors {
  const errors: AuthFieldErrors = {};
  if (input.name.trim().length === 0) {
    errors.name = 'اكتب اسمك';
  }
  if (!EMAIL_PATTERN.test(normalizeEmail(input.email))) {
    errors.email = 'اكتب بريدًا إلكترونيًا صحيحًا';
  }
  if (input.password.length < MIN_PASSWORD_LENGTH) {
    errors.password = 'كلمة المرور ٦ أحرف على الأقل';
  }
  return errors;
}

export function hasErrors(errors: AuthFieldErrors): boolean {
  return Object.keys(errors).length > 0;
}
