// Pure helpers of the notify-status Edge Function. No imports, so Jest can test them and Deno can
// run them unchanged.

export type Lang = 'ar' | 'en';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The status id from `{ status_id }`, sent by our trigger. */
export function parseStatusId(body: unknown): string | null {
  if (typeof body !== 'object' || body === null) return null;
  const id = (body as { status_id?: unknown }).status_id;
  return typeof id === 'string' && UUID.test(id) ? id.toLowerCase() : null;
}

/** Only a status set moments ago may trigger a push. */
export function isFresh(createdAt: string, now: number, windowMs = 120_000): boolean {
  const created = Date.parse(createdAt);
  return Number.isFinite(created) && Math.abs(now - created) <= windowMs;
}

// The preset statuses as the app words them (a test keeps the two the same).
export const PRESET_TEXT: Record<string, { emoji: string; ar: string; en: string }> = {
  love: { emoji: '❤️', ar: 'بحبك', en: 'Love you' },
  miss_you: { emoji: '🥺', ar: 'وحشتني', en: 'Miss you' },
  happy: { emoji: '😊', ar: 'مبسوط', en: 'Happy' },
  sad: { emoji: '😢', ar: 'زعلان', en: 'Sad' },
  angry: { emoji: '😠', ar: 'متضايق', en: 'Upset' },
  waiting: { emoji: '⏳', ar: 'مستنيك', en: 'Waiting for you' },
  at_work: { emoji: '💼', ar: 'في الشغل', en: 'At work' },
  studying: { emoji: '📚', ar: 'بذاكر', en: 'Studying' },
  sleeping: { emoji: '😴', ar: 'نايم', en: 'Sleeping' },
};

/** The title is the sender as the receiver knows them: their own nickname, else the name. */
export function buildStatusPush(input: {
  lang: Lang;
  presetId: string | null;
  emoji: string | null;
  label: string | null;
  nickname: string | null | undefined;
  profileName: string | null | undefined;
}): { title: string; body: string } {
  const title =
    input.nickname?.trim() ||
    input.profileName?.trim() ||
    (input.lang === 'ar' ? 'شريكك' : 'Your partner');
  const preset = input.presetId ? PRESET_TEXT[input.presetId] : undefined;
  const words = preset
    ? `${preset.emoji} ${preset[input.lang]}`
    : `${input.emoji ?? ''} ${input.label ?? ''}`.trim();
  const head = input.lang === 'ar' ? 'حالة جديدة' : 'New status';
  // A preset from a newer app than this function: say only that there is one.
  return { title, body: words ? `${head}: ${words}` : head };
}
