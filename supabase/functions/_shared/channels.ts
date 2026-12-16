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

/** What a person switches on or off: one category is one Android channel. */
export type CategoryId = (typeof CATEGORY_IDS)[number];

export type ChannelImportance = 'high' | 'default' | 'low';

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
  /**
   * The push text could be private (a message, a mood). Such a push shows its text only when the
   * receiver switched "push previews" on (MA3-172); otherwise it is the generic text.
   */
  sensitive: boolean;
  /** Milliseconds: pause, vibrate, pause, vibrate... */
  vibration: number[];
};

const SOFT = [0, 150];
const NORMAL = [0, 250, 250, 250];

export const CHANNELS: readonly ChannelDef[] = [
  { category: 'habit_added', androidId: 'habit_added_v1', status: 'live', importance: 'high', sensitive: false, vibration: NORMAL },
  { category: 'habit_finished', androidId: 'habit_finished_v1', status: 'live', importance: 'default', sensitive: false, vibration: SOFT },
  { category: 'reminders', androidId: 'reminders_v1', status: 'live', importance: 'high', sensitive: false, vibration: NORMAL },
  { category: 'message', androidId: 'message_v1', status: 'planned', importance: 'high', sensitive: true, vibration: NORMAL },
  { category: 'ping', androidId: 'ping_v1', status: 'planned', importance: 'high', sensitive: false, vibration: [0, 120, 120, 120, 120, 120] },
  { category: 'special_date', androidId: 'special_date_v1', status: 'planned', importance: 'default', sensitive: false, vibration: SOFT },
  { category: 'mood', androidId: 'mood_v1', status: 'planned', importance: 'low', sensitive: true, vibration: [] },
];

/** Android ids that older builds created and that the app deletes at startup. */
export const LEGACY_CHANNEL_IDS: readonly string[] = ['reminders', 'default'];

export const MAX_CHANNELS = 12;

export function channelFor(category: CategoryId): ChannelDef {
  const found = CHANNELS.find((channel) => channel.category === category);
  if (!found) throw new Error(`unknown notification category: ${category}`);
  return found;
}

export function isCategoryId(value: unknown): value is CategoryId {
  return typeof value === 'string' && (CATEGORY_IDS as readonly string[]).includes(value);
}

/** Channels the app creates at startup. */
export function liveChannels(): ChannelDef[] {
  return CHANNELS.filter((channel) => channel.status === 'live');
}
