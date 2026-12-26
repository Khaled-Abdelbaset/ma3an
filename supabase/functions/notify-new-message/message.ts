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
    ...(about.scheduledId ? { scheduled: '1', arrival: about.scheduledId } : {}),
    ...(about.secretId ? { secret: about.secretId } : {}),
  };
}

/** Only a message sent moments ago may trigger a push. */
export function isFresh(createdAt: string, now: number, windowMs = 120_000): boolean {
  const created = Date.parse(createdAt);
  return Number.isFinite(created) && now - created >= -windowMs && now - created <= windowMs;
}

// What arrived, never what it says (MA3-322). A sticker, photo or sound is only an id, so its
// push says what it is, not which one. Text, and any kind newer than this function, is a message.
const KIND_TEXT: Record<string, Record<Lang, string>> = {
  text: { ar: 'رسالة جديدة', en: 'New message' },
  sticker: { ar: 'ملصق', en: 'Sticker' },
  photo: { ar: 'صورة', en: 'Photo' },
  voice: { ar: 'رسالة صوتية', en: 'Voice note' },
  sound: { ar: 'صوت', en: 'A sound' },
  secret: { ar: 'رسالة سرية', en: 'Secret message' },
};

/**
 * The push text: the sender as the receiver knows them (the receiver's own nickname, else the
 * sender's name) and the kind of thing that arrived. It takes no message text on purpose.
 */
export function buildMessagePush(input: {
  lang: Lang;
  nickname: string | null | undefined;
  profileName: string | null | undefined;
  kind: string;
}): { title: string; body: string } {
  const title =
    input.nickname?.trim() ||
    input.profileName?.trim() ||
    (input.lang === 'ar' ? 'شريكك' : 'Your partner');
  return { title, body: (KIND_TEXT[input.kind] ?? KIND_TEXT.text)[input.lang] };
}
