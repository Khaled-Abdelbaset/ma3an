// Pure helpers of the notify-sit-down Edge Function. No imports, so Jest can test them and Deno can
// run them unchanged.

export type Lang = 'ar' | 'en';
export type SitEvent = 'moved' | 'started';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `{ cycle_id, event }`, sent by our trigger. */
export function parseSitCall(body: unknown): { cycleId: string; event: SitEvent } | null {
  if (typeof body !== 'object' || body === null) return null;
  const { cycle_id: id, event } = body as { cycle_id?: unknown; event?: unknown };
  if (typeof id !== 'string' || !UUID.test(id)) return null;
  if (event !== 'moved' && event !== 'started') return null;
  return { cycleId: id.toLowerCase(), event };
}

/** Only something that happened moments ago may trigger a push. */
export function isFresh(at: string | null, now: number, windowMs = 120_000): boolean {
  const time = Date.parse(at ?? '');
  return Number.isFinite(time) && Math.abs(now - time) <= windowMs;
}

/** `2027-03-18` as that day in the receiver's language, without moving it by a time zone. */
export function dayText(day: string, lang: Lang): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
}

/** Never anything either person wrote: the server cannot read it, and must not need to. */
export function buildSitPush(input: {
  lang: Lang;
  event: SitEvent;
  day: string;
  nickname: string | null | undefined;
  profileName: string | null | undefined;
}): { title: string; body: string } {
  const title =
    input.nickname?.trim() ||
    input.profileName?.trim() ||
    (input.lang === 'ar' ? 'شريكك' : 'Your partner');
  if (input.event === 'started') {
    return {
      title,
      body: input.lang === 'ar' ? 'القعدة بدأت، تعالى 🤍' : 'Our Monthly Moment has started. Come 🤍',
    };
  }
  const day = dayText(input.day, input.lang);
  return {
    title,
    body: input.lang === 'ar' ? `قعدتنا بقت يوم ${day}` : `Our Monthly Moment is now on ${day}`,
  };
}
