const GENERIC = 'حدث خطأ غير متوقع، حاول مرة أخرى';

/** Turns a Supabase auth error into a clear Arabic message. Matches on `code`, then on text. */
export function authErrorMessage(error: { code?: string; message?: string; status?: number }) {
  const code = error.code ?? '';
  const message = (error.message ?? '').toLowerCase();

  if (code === 'invalid_credentials' || message.includes('invalid login credentials')) {
    return 'البريد الإلكتروني أو كلمة المرور غير صحيحة';
  }
  if (code === 'user_already_exists' || message.includes('already registered')) {
    return 'هذا البريد مسجّل من قبل، جرّب تسجيل الدخول';
  }
  if (code === 'weak_password' || message.includes('password should be')) {
    return 'كلمة المرور ضعيفة، استخدم ٦ أحرف على الأقل';
  }
  if (code === 'email_not_confirmed') {
    return 'يجب تأكيد البريد الإلكتروني أولًا';
  }
  if (code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit') {
    return 'محاولات كثيرة، انتظر قليلًا ثم حاول مرة أخرى';
  }
  if (code === 'validation_failed' || message.includes('invalid format')) {
    return 'اكتب بريدًا إلكترونيًا صحيحًا';
  }
  if (message.includes('network') || message.includes('fetch') || error.status === 0) {
    return 'تعذّر الاتصال بالإنترنت، تحقق من الشبكة وحاول مرة أخرى';
  }
  return GENERIC;
}
