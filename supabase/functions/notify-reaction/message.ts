// Pure helpers of the notify-reaction Edge Function. No imports, so Jest can test them and Deno
// can run them unchanged.

export type Lang = 'ar' | 'en';
export type TargetType = 'message' | 'status';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The reaction id from `{ reaction_id }`, sent by our trigger. */
export function parseReactionId(body: unknown): string | null {
  if (typeof body !== 'object' || body === null) return null;
  const id = (body as { reaction_id?: unknown }).reaction_id;
  return typeof id === 'string' && UUID.test(id) ? id.toLowerCase() : null;
}

/** Only a reaction added moments ago may trigger a push. */
export function isFresh(createdAt: string, now: number, windowMs = 120_000): boolean {
  const created = Date.parse(createdAt);
  return Number.isFinite(created) && Math.abs(now - created) <= windowMs;
}

// No verb, so that neither person's gender matters.
const TEXT: Record<Lang, Record<TargetType, string>> = {
  ar: { message: 'تفاعل جديد على رسالتك', status: 'تفاعل جديد على حالتك' },
  en: { message: 'Reacted to your message', status: 'Reacted to your mood' },
};

/**
 * The title is the sender as the receiver knows them: their own nickname, else the name. The emoji
 * is left out on purpose: a push carries no content.
 */
export function buildReactionPush(input: {
  lang: Lang;
  target: TargetType;
  nickname: string | null | undefined;
  profileName: string | null | undefined;
}): { title: string; body: string } {
  const title =
    input.nickname?.trim() ||
    input.profileName?.trim() ||
    (input.lang === 'ar' ? 'شريكك' : 'Your partner');
  return { title, body: TEXT[input.lang][input.target] };
}
