import { buildPingPush, isFresh, parsePingId, pingPushData } from './message';

const ID = '0f8fad5b-d9cb-469f-a165-70867728950e';

describe('notify-ping helpers', () => {
  it('accepts only a well-formed ping id', () => {
    expect(parsePingId({ ping_id: ID.toUpperCase() })).toBe(ID);
    expect(parsePingId({ ping_id: 'nope' })).toBeNull();
    expect(parsePingId(null)).toBeNull();
  });

  it('refuses an old ping', () => {
    const now = Date.parse('2026-12-23T12:00:00Z');
    expect(isFresh('2026-12-23T11:59:00Z', now)).toBe(true);
    expect(isFresh('2026-12-23T11:50:00Z', now)).toBe(false);
    expect(isFresh('garbage', now)).toBe(false);
  });

  it("names the sender with the receiver's nickname, in the receiver's language", () => {
    const base = { kind: 'thinking' as const, profileName: 'Ali' };
    expect(buildPingPush({ ...base, lang: 'ar', nickname: 'حبيبي' })).toEqual({
      title: 'حبيبي',
      body: '💗 أنت في بالي',
    });
    expect(buildPingPush({ ...base, lang: 'en', nickname: ' ' })).toEqual({
      title: 'Ali',
      body: '💗 Thinking of you',
    });
  });

  it('opens the Room for partner pings and the space for a habit reminder', () => {
    expect(pingPushData('s', 'nudge_long')).toEqual({ spaceId: 's', room: '1', ping: '1' });
    expect(pingPushData('s', 'habit')).toEqual({ spaceId: 's' });
  });
});
