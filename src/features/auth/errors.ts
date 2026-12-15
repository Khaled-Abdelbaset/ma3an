import { t } from '@/i18n';

import { MIN_PASSWORD_LENGTH } from './validation';

/** Turns an error from the native Google picker or Supabase's token exchange into the app language. */
export function googleErrorMessage(error: {
  code?: string | number;
  message?: string;
  status?: number;
}) {
  const code = String(error.code ?? '');
  if (code === 'SIGN_IN_CANCELLED' || code === '12501') {
    return t('auth.err.googleCancelled');
  }
  if (code === 'IN_PROGRESS') return t('auth.err.googleInProgress');
  if (code === 'PLAY_SERVICES_NOT_AVAILABLE') {
    return t('auth.err.playServices');
  }
  if (code === 'MISSING_CLIENT_ID' || code === 'NO_ID_TOKEN') {
    return t('auth.err.googleFailed');
  }
  return authErrorMessage({ code, message: error.message, status: error.status });
}

/** Turns a Supabase auth error into a clear message. Matches on `code`, then on text. */
export function authErrorMessage(error: { code?: string; message?: string; status?: number }) {
  const code = error.code ?? '';
  const message = (error.message ?? '').toLowerCase();

  if (code === 'invalid_credentials' || message.includes('invalid login credentials')) {
    return t('auth.err.invalidCredentials');
  }
  if (code === 'user_already_exists' || message.includes('already registered')) {
    return t('auth.err.alreadyRegistered');
  }
  if (code === 'weak_password' || message.includes('password should be')) {
    return t('auth.err.weakPassword', { min: MIN_PASSWORD_LENGTH });
  }
  if (code === 'email_not_confirmed') {
    return t('auth.err.emailNotConfirmed');
  }
  if (code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit') {
    return t('auth.err.rateLimit');
  }
  if (code === 'validation_failed' || message.includes('invalid format')) {
    return t('auth.val.email');
  }
  if (message.includes('network') || message.includes('fetch') || error.status === 0) {
    return t('error.network');
  }
  return t('error.generic');
}
