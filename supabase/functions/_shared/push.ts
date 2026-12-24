// Shared way to build one Expo push message (MA3-168). Every push function goes through it, so
// each push has the receiver's language, a registered Android channel and, for a person who
// chose "no content in pushes", a generic text instead of the real one. No imports.

export type PushLang = 'ar' | 'en';

export type ExpoPush = {
  to: string;
  title: string;
  body: string;
  sound: 'default';
  channelId: string;
  data: Record<string, string>;
  /** Absent means normal on Android, which may wait until a sleeping phone wakes. */
  priority?: 'high';
};

const GENERIC: Record<PushLang, { title: string; body: string }> = {
  ar: { title: 'معًا', body: 'لديك إشعار جديد' },
  en: { title: 'Ma3an', body: 'You have a new notification' },
};

/** Text for a push whose content must stay hidden: it says only that something happened. */
export function genericText(lang: PushLang): { title: string; body: string } {
  return GENERIC[lang];
}

/** The language of a stored token row; anything but English is Arabic, the app default. */
export function pushLang(value: unknown): PushLang {
  return value === 'en' ? 'en' : 'ar';
}

export function buildExpoPush(input: {
  to: string;
  channelId: string;
  lang: PushLang;
  title: string;
  body: string;
  data: Record<string, string>;
  /** The receiver chose no content in pushes: send the generic text, keep the routing data. */
  hideContent?: boolean;
  /** For a push that is only worth something right now (a ping). */
  priority?: 'high';
}): ExpoPush {
  const text = input.hideContent ? genericText(input.lang) : { title: input.title, body: input.body };
  return {
    to: input.to,
    title: text.title,
    body: text.body,
    sound: 'default',
    channelId: input.channelId,
    data: input.data,
    ...(input.priority ? { priority: input.priority } : {}),
  };
}

/**
 * Whether a push must show the generic text. Only sensitive categories (messages, moods) can hide
 * their content, and they do unless the receiver consented to previews; a missing consent counts
 * as "no previews" because the default is the most private option.
 */
export function shouldHideContent(sensitive: boolean, previewsConsented: boolean | null | undefined): boolean {
  return sensitive && previewsConsented !== true;
}
