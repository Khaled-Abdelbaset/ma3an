const GENERIC = 'حدث خطأ غير متوقع، حاول مرة أخرى';

/** Turns an error from the native Google picker or Supabase's token exchange into Arabic. */
export function googleErrorMessage(error: {
  code?: string | number;
  message?: string;
  status?: number;
}) {
  const code = String(error.code ?? '');
  if (code === 'SIGN_IN_CANCELLED' || code === '12501') {
    return 'تم إلغاء تسجيل الدخول باستخدام Google';
  }
  if (code === 'IN_PROGRESS') return 'جارٍ تسجيل الدخول، انتظر قليلًا';
  if (code === 'PLAY_SERVICES_NOT_AVAILABLE') {
    return 'خدمات Google Play غير متوفرة أو تحتاج إلى تحديث على هذا الجهاز';
  }
  if (code === 'MISSING_CLIENT_ID' || code === 'NO_ID_TOKEN') {
    return 'تعذّر تسجيل الدخول باستخدام Google، حاول مرة أخرى';
  }
  return authErrorMessage({ code, message: error.message, status: error.status });
}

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
