const GENERIC = 'حدث خطأ غير متوقع، حاول مرة أخرى';

/**
 * Turns a Supabase/Postgres error from the habits table into a clear Arabic message.
 * Codes come from the policies and constraints in docs/DATABASE.md:
 *  - 42501: RLS denied the write, so the caller isn't a member of the space.
 *  - 23514: a check constraint failed (title length, or kind/target mismatch).
 *  - 23503: foreign key failed, e.g. the section was deleted by another member meanwhile.
 *  - PGRST116 / `not_found`: the habit no longer exists (another member deleted it).
 */
export function habitErrorMessage(error: { code?: string; message?: string }): string {
  const code = error.code ?? '';
  const message = (error.message ?? '').toLowerCase();

  if (code === '42501' || message.includes('row-level security')) {
    return 'ليس لديك صلاحية تعديل عادات هذه المساحة';
  }
  if (code === '23514') {
    return 'بيانات العادة غير صحيحة: تأكد من الاسم ومن أن الهدف بين ٢ و١٠٠٬٠٠٠';
  }
  if (code === '23503') {
    return 'القسم المختار لم يعد موجودًا، اختر قسمًا آخر';
  }
  if (code === 'PGRST116' || code === 'not_found') {
    return 'هذه العادة لم تعد موجودة، ربما حذفها أحد الأعضاء';
  }
  if (message.includes('network') || message.includes('fetch')) {
    return 'تعذّر الاتصال بالإنترنت، تحقق من الشبكة وحاول مرة أخرى';
  }
  return GENERIC;
}
