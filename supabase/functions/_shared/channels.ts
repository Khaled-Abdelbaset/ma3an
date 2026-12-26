// The registry of notification channels (MA3-168, X5). One typed list that the app (to create
// the Android channels) and the Edge Functions (to pick a channel and honour preferences) both
// import. No imports, so Jest and Deno can both load it unchanged.
//
// Android fixes a channel's sound, vibration and importance when it is first created, so a
// channel can never be edited. To change one, add a new version (`habit_added_v2`), keep the
// category, and delete the old channel at startup. Total channels are capped at about 12.

export const CATEGORY_IDS = [
  'habit_added',
  'habit_finished',
  'reminders',
  'message',
  'ping',
  'special_date',
  'mood',
] as const;

/**
 * What a person switches on or off. A category is usually one Android channel; pings have one per
 * kind, because the vibration pattern is what tells them apart and it belongs to the channel.
 */
export type CategoryId = (typeof CATEGORY_IDS)[number];

export type ChannelImportance = 'high' | 'default' | 'low';

/**
 * Which of the two sounds a person chose (V6-12) a channel plays: the app's (Tasks) or the
 * Room's, which follows the app's when none was chosen for it.
 */
export type SoundScope = 'app' | 'room';

export type ChannelDef = {
  category: CategoryId;
  /** The Android channel id; the number is the version. */
  androidId: string;
  /**
   * `live`: a push or reminder of this kind exists and the channel is created at startup.
   * `planned`: the id is reserved for a coming feature (the couples Room) and nothing creates it yet,
   * so the phone's settings do not list channels that never ring.
   */
  status: 'live' | 'planned';
  importance: ChannelImportance;
  scope: SoundScope;
  /**
   * The push text could be private (a mood). Such a push shows its text only when the receiver
   * switched "mood in notifications" on (consent `push_previews`); otherwise it is the generic
   * text. Message pushes are not listed: they never carry the message (MA3-322).
   */
  sensitive: boolean;
  /** Milliseconds: pause, vibrate, pause, vibrate... */
  vibration: number[];
  /** Name in the phone's settings (`notifChannels.<nameKey>`); the category when absent. */
  nameKey?: string;
};

const SOFT = [0, 150];
const NORMAL = [0, 250, 250, 250];

// The partner pings ring like a call (MA3-183): about 3, 5 and 7 seconds, told apart by rhythm.
const RING_3S = [0, 800, 300, 800, 300, 800];
const RING_5S = [0, 1400, 400, 1400, 400, 1400];
// Five heartbeats (two beats, then a rest).
const HEARTBEAT = [300, 200, 300];
const RING_7S = [0, ...HEARTBEAT, ...[1, 2, 3, 4].flatMap(() => [750, ...HEARTBEAT])];

export const CHANNELS: readonly ChannelDef[] = [
  { category: 'habit_added', androidId: 'habit_added_v1', status: 'live', importance: 'high', scope: 'app', sensitive: false, vibration: NORMAL },
  { category: 'habit_finished', androidId: 'habit_finished_v1', status: 'live', importance: 'default', scope: 'app', sensitive: false, vibration: SOFT },
  { category: 'reminders', androidId: 'reminders_v1', status: 'live', importance: 'high', scope: 'app', sensitive: false, vibration: NORMAL },
  // The special dates are the Room's, so their local reminders ring with its sound.
  { category: 'reminders', androidId: 'date_reminders_v1', nameKey: 'date_reminders', status: 'live', importance: 'high', scope: 'room', sensitive: false, vibration: NORMAL },
  { category: 'message', androidId: 'message_v1', status: 'live', importance: 'high', scope: 'room', sensitive: false, vibration: NORMAL },
  { category: 'ping', androidId: 'ping_thinking_v2', nameKey: 'ping_thinking', status: 'live', importance: 'high', scope: 'room', sensitive: false, vibration: RING_7S },
  { category: 'ping', androidId: 'ping_nudge_soft_v2', nameKey: 'ping_nudge_soft', status: 'live', importance: 'high', scope: 'room', sensitive: false, vibration: RING_3S },
  { category: 'ping', androidId: 'ping_nudge_long_v2', nameKey: 'ping_nudge_long', status: 'live', importance: 'high', scope: 'room', sensitive: false, vibration: RING_5S },
  // The habit reminder stays one short buzz: it is not a partner calling.
  { category: 'ping', androidId: 'ping_reminder_v1', nameKey: 'ping_reminder', status: 'live', importance: 'high', scope: 'app', sensitive: false, vibration: SOFT },
  { category: 'special_date', androidId: 'special_date_v1', status: 'planned', importance: 'default', scope: 'room', sensitive: false, vibration: SOFT },
  { category: 'mood', androidId: 'mood_v1', status: 'live', importance: 'default', scope: 'room', sensitive: true, vibration: SOFT },
];

/** Android ids that older builds created and that the app deletes at startup. */
export const LEGACY_CHANNEL_IDS: readonly string[] = [
  'reminders',
  'default',
  'ping_thinking_v1',
  'ping_nudge_soft_v1',
  'ping_nudge_long_v1',
];

export const MAX_CHANNELS = 12;

export function channelFor(category: CategoryId): ChannelDef {
  const found = CHANNELS.find((channel) => channel.category === category);
  if (!found) throw new Error(`unknown notification category: ${category}`);
  return found;
}

export type PingKind = 'thinking' | 'nudge_soft' | 'nudge_long' | 'habit';

const PING_CHANNELS: Record<PingKind, string> = {
  thinking: 'ping_thinking_v2',
  nudge_soft: 'ping_nudge_soft_v2',
  nudge_long: 'ping_nudge_long_v2',
  habit: 'ping_reminder_v1',
};

export function isPingKind(value: unknown): value is PingKind {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(PING_CHANNELS, value);
}

/** The Android channel of one kind of ping (MA3-183). */
export function pingChannelId(kind: PingKind): string {
  return PING_CHANNELS[kind];
}

export function isCategoryId(value: unknown): value is CategoryId {
  return typeof value === 'string' && (CATEGORY_IDS as readonly string[]).includes(value);
}

/**
 * A push token's row, as far as sounds go: the tag of the sound this phone chose for each scope.
 * Empty (or a column that does not exist yet) is the phone's default sound.
 */
export type SoundTags = { app_sound?: unknown; room_sound?: unknown };

export const SOUND_TAG = /^(silent|s[0-9a-f]{8})$/;

/**
 * The channel to use on one phone. Android fixes a channel's sound when it is created, so a
 * chosen sound has its own channel: `<id>__<tag>`. No tag is the registry's own id.
 */
export function soundChannelId(androidId: string, tags?: SoundTags | null): string {
  const channel = CHANNELS.find((c) => c.androidId === androidId);
  const tag = channel && tags?.[`${channel.scope}_sound`];
  return typeof tag === 'string' && SOUND_TAG.test(tag) ? `${androidId}__${tag}` : androidId;
}

/** The registry id of a channel on the phone, whatever its sound. */
export function baseChannelId(id: string): string {
  return id.split('__')[0];
}

/** Channels the app creates at startup. */
export function liveChannels(): ChannelDef[] {
  return CHANNELS.filter((channel) => channel.status === 'live');
}
