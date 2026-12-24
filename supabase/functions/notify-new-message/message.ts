// Pure helpers of the notify-new-message Edge Function. No imports, so Jest can test them and
// Deno can run them unchanged.

export type Lang = 'ar' | 'en';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The message id from `{ message_id }`, sent by our trigger. */
export function parseMessageId(body: unknown): string | null {
  if (typeof body !== 'object' || body === null) return null;
  const id = (body as { message_id?: unknown }).message_id;
  return typeof id === 'string' && UUID.test(id) ? id.toLowerCase() : null;
}

/** The arrival id from `{ scheduled_id }`, sent by the trigger of scheduled_arrivals. */
export function parseScheduledId(body: unknown): string | null {
  if (typeof body !== 'object' || body === null) return null;
  return parseMessageId({ message_id: (body as { scheduled_id?: unknown }).scheduled_id });
}

/** The secret's id from `{ secret_id }`, sent by the trigger of room_secrets. */
export function parseSecretId(body: unknown): string | null {
  if (typeof body !== 'object' || body === null) return null;
  return parseMessageId({ message_id: (body as { secret_id?: unknown }).secret_id });
}

/** What the phone needs to open the right screen: ids only, never any text. */
export function buildMessageData(
  spaceId: string,
  about: { scheduledId?: string | null; secretId?: string | null },
): Record<string, string> {
  return {
    spaceId,
    room: '1',
    ...(about.scheduledId ? { scheduled: '1' } : {}),
    ...(about.secretId ? { secret: about.secretId } : {}),
  };
}

/** Only a message sent moments ago may trigger a push. */
export function isFresh(createdAt: string, now: number, windowMs = 120_000): boolean {
  const created = Date.parse(createdAt);
  return Number.isFinite(created) && now - created >= -windowMs && now - created <= windowMs;
}

const PREVIEW_MAX = 140;

/** The start of a message, cut between characters (never inside an emoji's surrogate pair). */
export function preview(text: string): string {
  const chars = [...text.trim()];
  return chars.length <= PREVIEW_MAX ? chars.join('') : `${chars.slice(0, PREVIEW_MAX).join('')}…`;
}

const KIND_TEXT: Record<string, Record<Lang, string>> = {
  sticker: { ar: 'ملصق', en: 'Sticker' },
  photo: { ar: 'صورة', en: 'Photo' },
  voice: { ar: 'رسالة صوتية', en: 'Voice note' },
  sound: { ar: 'صوت', en: 'A sound' },
};

/**
 * The push text: the sender as the receiver knows them (the receiver's own nickname, else the
 * sender's name) and the start of the message. Only used when the receiver allows previews; the
 * shared push builder swaps in a generic text otherwise.
 */
export function buildMessagePush(input: {
  lang: Lang;
  nickname: string | null | undefined;
  profileName: string | null | undefined;
  body: string | null;
  kind?: string;
}): { title: string; body: string } {
  const title =
    input.nickname?.trim() ||
    input.profileName?.trim() ||
    (input.lang === 'ar' ? 'شريكك' : 'Your partner');
  // A sticker, photo or sound is only an id: its push says what it is, not which one.
  const named = input.kind ? KIND_TEXT[input.kind]?.[input.lang] : undefined;
  // A secret says only that it is one, whatever the preview setting.
  const text =
    input.kind === 'secret'
      ? input.lang === 'ar'
        ? 'رسالة سرية'
        : 'Secret message'
      : named !== undefined
      ? named
      : input.body
        ? preview(input.body)
        : input.lang === 'ar'
          ? 'أرسل لك رسالة'
          : 'Sent you a message';
  return { title, body: text };
}
