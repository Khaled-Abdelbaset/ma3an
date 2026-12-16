import { CATEGORY_IDS, CHANNELS, LEGACY_CHANNEL_IDS, MAX_CHANNELS, channelFor, isCategoryId, liveChannels } from './channels';

describe('channel registry', () => {
  it('has one channel per category and stays under the cap', () => {
    expect(CHANNELS.map((c) => c.category).sort()).toEqual([...CATEGORY_IDS].sort());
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

  it('creates only live channels at startup, and the first release has three of them', () => {
    expect(liveChannels().map((c) => c.category)).toEqual(['habit_added', 'habit_finished', 'reminders']);
  });

  it('looks a channel up and recognises categories', () => {
    expect(channelFor('reminders').androidId).toBe('reminders_v1');
    expect(isCategoryId('ping')).toBe(true);
    expect(isCategoryId('nope')).toBe(false);
    expect(isCategoryId(3)).toBe(false);
  });

  it('marks only the private categories as sensitive', () => {
    expect(CHANNELS.filter((c) => c.sensitive).map((c) => c.category)).toEqual(['message', 'mood']);
  });
});
