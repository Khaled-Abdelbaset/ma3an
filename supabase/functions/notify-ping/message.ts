// Pure helpers of the notify-ping Edge Function. No imports, so Jest can test them and Deno can
// run them unchanged.

export type Lang = 'ar' | 'en';
export type PingKind = 'thinking' | 'nudge_soft' | 'nudge_long' | 'habit';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The ping id from `{ ping_id }`, sent by our trigger. */
export function parsePingId(body: unknown): string | null {
  if (typeof body !== 'object' || body === null) return null;
  const id = (body as { ping_id?: unknown }).ping_id;
  return typeof id === 'string' && UUID.test(id) ? id.toLowerCase() : null;
}

/** Only a ping sent moments ago may trigger a push. */
export function isFresh(createdAt: string, now: number, windowMs = 120_000): boolean {
  const created = Date.parse(createdAt);
  return Number.isFinite(created) && Math.abs(now - created) <= windowMs;
}

// Worded so that neither the sender's nor the receiver's gender matters.
const TEXT: Record<Lang, Record<PingKind, string>> = {
  ar: {
    thinking: '💗 أنت في بالي',
    nudge_soft: '👋 نكزة خفيفة',
    nudge_long: '📳 نكزة طويلة',
    habit: '⏰ تذكير بعادات اليوم',
  },
  en: {
    thinking: '💗 Thinking of you',
    nudge_soft: '👋 A gentle nudge',
    nudge_long: '📳 A long nudge',
    habit: "⏰ A reminder about today's habits",
  },
};

/** The title is the sender as the receiver knows them: their own nickname, else the name. */
export function buildPingPush(input: {
  lang: Lang;
  kind: PingKind;
  nickname: string | null | undefined;
  profileName: string | null | undefined;
}): { title: string; body: string } {
  const title = input.nickname?.trim() || input.profileName?.trim() || (input.lang === 'ar' ? 'معًا' : 'Ma3an');
  return { title, body: TEXT[input.lang][input.kind] };
}

/**
 * The routing data. Pings between partners open the Room, where they appear (`ping` lets the
 * phone show it even while that Room is open); a habit reminder opens the space's habits.
 */
export function pingPushData(spaceId: string, kind: PingKind): Record<string, string> {
  return kind === 'habit' ? { spaceId } : { spaceId, room: '1', ping: '1' };
}
