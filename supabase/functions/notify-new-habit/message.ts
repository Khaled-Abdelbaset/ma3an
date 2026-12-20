// Pure helpers of the notify-new-habit Edge Function. No imports, so Jest can test them and
// Deno can run them unchanged.

export type Lang = 'ar' | 'en';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The habit id from `{ habit_id }` (our trigger) or `{ record: { id } }` (a database webhook). */
export function parseHabitId(body: unknown): string | null {
  if (typeof body !== 'object' || body === null) return null;
  const record = body as { habit_id?: unknown; record?: { id?: unknown } | null };
  const id = record.habit_id ?? record.record?.id;
  return typeof id === 'string' && UUID.test(id) ? id.toLowerCase() : null;
}

/** Only a habit created moments ago may trigger a push. */
export function isFresh(createdAt: string, now: number, windowMs = 120_000): boolean {
  const created = Date.parse(createdAt);
  return Number.isFinite(created) && now - created >= -windowMs && now - created <= windowMs;
}

/** 1000 -> "1,000" in English and "١٬٠٠٠" in Arabic. */
export function formatCount(value: number, lang: Lang): string {
  const grouped = String(Math.trunc(value)).replace(/\B(?=(\d{3})+(?!\d))/g, lang === 'ar' ? '٬' : ',');
  return lang === 'ar'
    ? grouped.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])
    : grouped;
}

export type NicknameRow = {
  owner_id: string;
  target_user_id: string;
  space_id: string;
  nickname: string;
};

/**
 * Each receiver's own nickname for the adder, for THIS space only. A nickname belongs to one space
 * (MA3-24), so a row about the same person from another space must never reach this push, even
 * if the query returned it.
 */
export function nicknamesForAdder(
  rows: NicknameRow[],
  adderId: string,
  spaceId: string,
): Map<string, string> {
  const out = new Map<string, string>();
  for (const row of rows) {
    if (row.target_user_id !== adderId || row.space_id !== spaceId) continue;
    const nickname = row.nickname?.trim();
    if (nickname) out.set(row.owner_id, nickname);
  }
  return out;
}

/**
 * Who the receiver sees as the adder: the receiver's OWN nickname for them if they set one
 * (nicknames are private to whoever set them, and belong to one space), else the adder's own name, else a neutral word.
 */
export function displayName(
  nickname: string | null | undefined,
  profileName: string | null | undefined,
  lang: Lang,
): string {
  return nickname?.trim() || profileName?.trim() || (lang === 'ar' ? 'شخص من مساحتك' : 'Someone in your space');
}

export type MessageInput = {
  lang: Lang;
  adderName: string;
  habitTitle: string;
  kind: string;
  target: number;
  spaceTitle: string;
};

/** The push text: the space as title, "<name> added a new habit: <habit> <goal>" as body. */
export function buildMessage(input: MessageInput): { title: string; body: string } {
  const goal = input.kind === 'counter' ? ` ${formatCount(input.target, input.lang)}` : '';
  const verb = input.lang === 'ar' ? 'أضاف عادة جديدة' : 'added a new habit';
  return {
    title: input.spaceTitle,
    body: `${input.adderName} ${verb}: ${input.habitTitle}${goal}`,
  };
}

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
