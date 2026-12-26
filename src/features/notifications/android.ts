import {
  baseChannelId,
  LEGACY_CHANNEL_IDS,
  liveChannels,
  soundChannelId,
  type ChannelDef,
  type SoundTags,
} from './channels';

export type PlannedChannel = ChannelDef & {
  /** The id on this phone: the registry's, plus the tag of a chosen sound. */
  id: string;
  /** The channel of the same kind that has the person's importance and vibration now. */
  copyFrom: string | null;
};

/**
 * What to do with the phone's Android channels: create every live channel of the registry with
 * the chosen sound, then delete the ids older builds made and the same channels with other
 * sounds. A channel that exists is created again on purpose: Android ignores a second create of
 * the same id, except for its name, which then follows the app language.
 */
export function planChannelSetup(
  existingIds: readonly string[],
  tags?: SoundTags,
): { create: PlannedChannel[]; remove: string[] } {
  const create = liveChannels().map((channel) => {
    const id = soundChannelId(channel.androidId, tags);
    const old = existingIds.find((e) => e !== id && baseChannelId(e) === channel.androidId);
    return { ...channel, id, copyFrom: existingIds.includes(id) ? null : (old ?? null) };
  });
  const live = new Set(liveChannels().map((channel) => channel.androidId));
  const wanted = new Set(create.map((channel) => channel.id));
  return {
    create,
    remove: existingIds.filter(
      (id) => !wanted.has(id) && (LEGACY_CHANNEL_IDS.includes(id) || live.has(baseChannelId(id))),
    ),
  };
}
