import { t } from '@/i18n';

export const MIN_PASSWORD_LENGTH = 6;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type AuthFieldErrors = Partial<Record<'name' | 'email' | 'password', string>>;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateSignIn(input: { email: string; password: string }): AuthFieldErrors {
  const errors: AuthFieldErrors = {};
  if (!EMAIL_PATTERN.test(normalizeEmail(input.email))) {
    errors.email = t('auth.val.email');
  }
  if (input.password.length === 0) {
    errors.password = t('auth.val.passwordRequired');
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
    errors.name = t('auth.val.name');
  }
  if (!EMAIL_PATTERN.test(normalizeEmail(input.email))) {
    errors.email = t('auth.val.email');
  }
  if (input.password.length < MIN_PASSWORD_LENGTH) {
    errors.password = t('auth.val.passwordMin', { min: MIN_PASSWORD_LENGTH });
  }
  return errors;
}

export function hasErrors(errors: AuthFieldErrors): boolean {
  return Object.keys(errors).length > 0;
}
