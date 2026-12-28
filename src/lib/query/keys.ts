/**
 * One place that names every cached fact. A key is `[kind, ...parts]`; every key that holds a
 * person's data has the signed-in user id right after the kind, so another account can never
 * read it (MA3-267, docs/DATA_LAYER.md §4 and §9).
 */
export type QueryKind =
  | 'spaces'
  | 'today'
  | 'history'
  | 'appearance'
  | 'photo'
  | 'members'
  | 'people'
  | 'nicknameForMe'
  | 'profile'
  | 'avatar'
  | 'sections'
  | 'habit'
  | 'settings'
  | 'consents'
  | 'room'
  | 'status'
  | 'stickerPacks'
  | 'stickerLibrary'
  | 'backup';

export const queryKeys = {
  /** My spaces with member faces and today's progress. */
  spaces: (userId: string) => ['spaces', userId] as const,
  /** One space's Today data for one local day. */
  today: (userId: string, spaceId: string, day: string) => ['today', userId, spaceId, day] as const,
  /** Every Today entry of a space (any day), for invalidation. */
  todayOf: (userId: string, spaceId: string) => ['today', userId, spaceId] as const,
  /** Finished check-ins of the past days for the streak window ending at `day`. */
  history: (userId: string, spaceId: string, day: string, habitKey: string) =>
    ['history', userId, spaceId, day, habitKey] as const,
  appearance: (userId: string, spaceId: string) => ['appearance', userId, spaceId] as const,
  /** A signed link for a private photo path. Memory only: a link expires. */
  photo: (path: string) => ['photo', path] as const,
  members: (userId: string, spaceId: string) => ['members', userId, spaceId] as const,
  /** Names and MY nicknames for the given people in one space. */
  people: (userId: string, spaceId: string, idsKey: string) =>
    ['people', userId, spaceId, idsKey] as const,
  peopleOf: (userId: string, spaceId: string) => ['people', userId, spaceId] as const,
  /** What my couple partner calls me in this space (QA #45). Its own kind: not my nicknames. */
  nicknameForMe: (userId: string, spaceId: string, otherId: string) =>
    ['nicknameForMe', userId, spaceId, otherId] as const,
  profile: (userId: string) => ['profile', userId] as const,
  /** A drawable link for my avatar source. Memory only. */
  avatar: (source: string | null) => ['avatar', source] as const,
  sections: (userId: string, spaceId: string) => ['sections', userId, spaceId] as const,
  /** One habit for the edit form. Memory only: a form starts from the server value. */
  habit: (habitId: string) => ['habit', habitId] as const,
  settings: (userId: string) => ['settings', userId] as const,
  consents: (userId: string) => ['consents', userId] as const,
  /** My Drive connection and what is in it. Memory only: holds an email address. */
  backup: (userId: string) => ['backup', userId] as const,
  /** Everything of one couple room. Memory only: never on disk. */
  roomMessages: (userId: string, spaceId: string) => ['room', userId, spaceId, 'messages'] as const,
  roomReceipts: (userId: string, spaceId: string) => ['room', userId, spaceId, 'receipts'] as const,
  roomOutbox: (userId: string, spaceId: string) => ['room', userId, spaceId, 'outbox'] as const,
  roomReactions: (userId: string, spaceId: string) =>
    ['room', userId, spaceId, 'reactions'] as const,
  /** Where something of my partner's is new (the Room home's menu). */
  roomUnread: (userId: string, spaceId: string) => ['room', userId, spaceId, 'unread'] as const,
  /** Scheduled messages that have arrived, mine and my partner's (MS7). */
  roomDelivered: (userId: string, spaceId: string) =>
    ['room', userId, spaceId, 'delivered'] as const,
  /** The envelopes of the Room's secret messages, never their words (SM1). */
  roomSecrets: (userId: string, spaceId: string) => ['room', userId, spaceId, 'secrets'] as const,
  /** My scheduled messages (MS7). */
  roomScheduled: (userId: string, spaceId: string) =>
    ['room', userId, spaceId, 'scheduled'] as const,
  /** My photos, voice notes and sounds on their way (MA3-11). Memory only. */
  roomMediaOutbox: (userId: string, spaceId: string) =>
    ['room', userId, spaceId, 'mediaOutbox'] as const,
  /** One photo or voice note's details, and the Room's storage use. Memory only. */
  roomMedia: (userId: string, mediaId: string) => ['room', userId, 'media', mediaId] as const,
  /** When my voice note was first played. */
  voicePlayed: (userId: string, mediaId: string) =>
    ['room', userId, 'media', mediaId, 'played'] as const,
  roomStorage: (userId: string, spaceId: string) => ['room', userId, spaceId, 'storage'] as const,
  /** The couple's own sounds (R3-6): the picker's list, and the one a message carries. */
  roomSounds: (userId: string, spaceId: string) => ['room', userId, spaceId, 'sounds'] as const,
  roomSound: (userId: string, soundId: string) => ['room', userId, 'sound', soundId] as const,
  /** The couple's shared board (MA3-322), and my changes on their way. Memory only. */
  boardStrokes: (userId: string, spaceId: string) => ['room', userId, spaceId, 'board'] as const,
  boardPending: (userId: string, spaceId: string) =>
    ['room', userId, spaceId, 'boardPending'] as const,
  boardHiding: (userId: string, spaceId: string) =>
    ['room', userId, spaceId, 'boardHiding'] as const,
  /** The pinned messages, and quoted ones older than the loaded history (MA3-11). */
  /** My starred messages (MA3-322). */
  roomStars: (userId: string, spaceId: string) => ['room', userId, spaceId, 'stars'] as const,
  /** The photos of the chat, newest first. */
  roomPhotos: (userId: string, spaceId: string) => ['room', userId, spaceId, 'photos'] as const,
  roomPins: (userId: string, spaceId: string) => ['room', userId, spaceId, 'pins'] as const,
  roomQuoted: (userId: string, spaceId: string, idsKey: string) =>
    ['room', userId, spaceId, 'quoted', idsKey] as const,
  roomQuotedOf: (userId: string, spaceId: string) => ['room', userId, spaceId, 'quoted'] as const,
  /** Ids I deleted for me since the app started, so they leave the screen at once. */
  roomHidden: (userId: string, spaceId: string) => ['room', userId, spaceId, 'hidden'] as const,
  /** Whether this phone's key is ready (PB3). Kind 'room': memory only. */
  deviceKey: (userId: string) => ['room', userId, 'deviceKey'] as const,
  /** My partner's current public key, and the safety code of the two. */
  roomKey: (userId: string, spaceId: string) => ['room', userId, 'roomKey', spaceId] as const,
  partnerKey: (userId: string, partnerId: string) =>
    ['room', userId, 'partnerKey', partnerId] as const,
  safetyCode: (userId: string, mine: string, theirs: string) =>
    ['room', userId, 'safetyCode', mine, theirs] as const,
  /** The one Room I am in, or null. Kind 'room': memory only. */
  myRoom: (userId: string) => ['room', userId, 'mine'] as const,
  /** Our chat's colour (V6-6). Kind 'room': memory only; the api keeps its own copy. */
  chatTheme: (userId: string, spaceId: string) => ['room', userId, 'theme', spaceId] as const,
  allChatThemes: (userId: string) => ['room', userId, 'theme'] as const,
  /** The Room's special dates (CP2). Kind 'room': memory only. */
  roomDates: (userId: string, spaceId: string) => ['room', userId, 'dates', spaceId] as const,
  /** Every Room's dates, for invalidation after a change that names no space. */
  allRoomDates: (userId: string) => ['room', userId, 'dates'] as const,
  /** The Memory Tree, opened on this phone. Kind 'room': memory only. */
  roomMemories: (userId: string, spaceId: string) => ['room', userId, 'memories', spaceId] as const,
  allRoomMemories: (userId: string) => ['room', userId, 'memories'] as const,
  /** The year-end. Memory only. */
  yearEnd: (userId: string, spaceId: string) => ['room', userId, 'year', spaceId] as const,
  yearItems: (userId: string, spaceId: string, year: number, phase: string) =>
    ['room', userId, 'year', spaceId, year, phase] as const,
  yearFiles: (userId: string, spaceId: string, ids: string) =>
    ['room', userId, 'year', spaceId, 'files', ids] as const,
  /** The monthly sit-down: the open month, the past ones, and one of them. Memory only. */
  sitDown: (userId: string, spaceId: string) => ['room', userId, 'sit', spaceId] as const,
  sitHome: (userId: string, spaceId: string) => ['room', userId, 'sit', spaceId, 'home'] as const,
  sitPast: (userId: string, spaceId: string) => ['room', userId, 'sit', spaceId, 'past'] as const,
  sitMonth: (userId: string, spaceId: string, cycleId: string) =>
    ['room', userId, 'sit', spaceId, 'month', cycleId] as const,
  allSitDown: (userId: string) => ['room', userId, 'sit'] as const,
  /** The Room's date lock (MA3-322). Kind 'room': memory only. */
  roomLock: (userId: string, spaceId: string) => ['room', userId, spaceId, 'lock'] as const,
  /** Message search, and the chat around one result (SM7). Kind 'room': memory only. */
  roomSearchOf: (userId: string, spaceId: string) => ['room', userId, spaceId, 'search'] as const,
  roomAroundOf: (userId: string, spaceId: string) => ['room', userId, spaceId, 'around'] as const,
  roomSearch: (userId: string, spaceId: string, term: string) =>
    ['room', userId, spaceId, 'search', term] as const,
  roomAround: (userId: string, spaceId: string, messageId: string) =>
    ['room', userId, spaceId, 'around', messageId] as const,
  /** One month of the mood log (CP6), under `statuses` so a new mood reloads it. */
  moodMonth: (userId: string, spaceId: string, firstDay: string) =>
    ['status', userId, spaceId, 'month', firstDay] as const,
  /** My pings of the last 24 hours (MA3-183). Kind 'room': memory only. */
  pingUsage: (userId: string) => ['room', userId, 'pingUsage'] as const,
  /** The newest status of each partner of a couple space. Memory only: a mood is private. */
  statuses: (userId: string, spaceId: string) => ['status', userId, spaceId] as const,
  /** The server sticker packs: the same for every account. */
  stickerPacks: () => ['stickerPacks'] as const,
  /** The online sticker catalogs: the same for every account. */
  stickerLibrary: () => ['stickerLibrary'] as const,
  roomStickers: (userId: string, spaceId: string) => ['room', userId, spaceId, 'stickers'] as const,
} as const;

/** The kind of a key (its first element), or null when the key is not one of ours. */
export function kindOf(queryKey: readonly unknown[]): QueryKind | null {
  const kind = queryKey[0];
  return typeof kind === 'string' ? (kind as QueryKind) : null;
}
