import { CATEGORY_IDS, CHANNELS, LEGACY_CHANNEL_IDS, MAX_CHANNELS, channelFor, isCategoryId, isPingKind, liveChannels, pingChannelId } from './channels';

describe('channel registry', () => {
  it('has a channel for every category and stays under the cap', () => {
    expect([...new Set(CHANNELS.map((c) => c.category))].sort()).toEqual([...CATEGORY_IDS].sort());
    expect(CHANNELS.length).toBeLessThanOrEqual(MAX_CHANNELS);
  });

  it('gives every channel a unique, versioned id that is not a legacy id', () => {
    const ids = CHANNELS.map((c) => c.androidId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(id).toMatch(/^[a-z_]+_v\d+$/);
      expect(LEGACY_CHANNEL_IDS).not.toContain(id);
    }
  });

  it('creates only live channels at startup, and leaves planned ones out', () => {
    expect([...new Set(liveChannels().map((c) => c.category))]).toEqual([
      'habit_added',
      'habit_finished',
      'reminders',
      'message',
      'ping',
      'mood',
    ]);
  });

  it('looks a channel up and recognises categories', () => {
    expect(channelFor('reminders').androidId).toBe('reminders_v1');
    expect(isCategoryId('ping')).toBe(true);
    expect(isCategoryId('nope')).toBe(false);
    expect(isCategoryId(3)).toBe(false);
  });

  it('gives each kind of ping its own channel, in the ping category', () => {
    const ids = (['thinking', 'nudge_soft', 'nudge_long', 'habit'] as const).map(pingChannelId);
    expect(new Set(ids).size).toBe(4);
    for (const id of ids) {
      expect(CHANNELS.find((c) => c.androidId === id)).toMatchObject({
        category: 'ping',
        status: 'live',
      });
    }
    expect(isPingKind('nudge_long')).toBe(true);
    expect(isPingKind('toString')).toBe(false);
  });

  it('rings for about 3, 5 and 7 seconds for the partner pings', () => {
    const ms = (kind: 'thinking' | 'nudge_soft' | 'nudge_long') =>
      CHANNELS.find((c) => c.androidId === pingChannelId(kind))!.vibration.reduce((a, b) => a + b);
    expect([ms('nudge_soft'), ms('nudge_long'), ms('thinking')]).toEqual([3000, 5000, 7000]);
  });

  it('moves the longer patterns to new ids and retires the old ones', () => {
    for (const kind of ['thinking', 'nudge_soft', 'nudge_long'] as const) {
      expect(pingChannelId(kind)).toBe(`ping_${kind}_v2`);
      expect(LEGACY_CHANNEL_IDS).toContain(`ping_${kind}_v1`);
    }
  });

  it('marks only the private categories as sensitive', () => {
    expect(CHANNELS.filter((c) => c.sensitive).map((c) => c.category)).toEqual(['message', 'mood']);
  });
});
