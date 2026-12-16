import { LEGACY_CHANNEL_IDS, liveChannels, type ChannelDef } from './channels';

/**
 * What to do with the phone's Android channels at startup: create every live channel of the
 * registry and delete the ids older builds made. A channel that exists is created again on
 * purpose: Android ignores a second create of the same id, except for its name, which then
 * follows the app language.
 */
export function planChannelSetup(existingIds: readonly string[]): {
  create: ChannelDef[];
  remove: string[];
} {
  const keep = new Set(liveChannels().map((channel) => channel.androidId));
  return {
    create: liveChannels(),
    remove: LEGACY_CHANNEL_IDS.filter((id) => existingIds.includes(id) && !keep.has(id)),
  };
}
