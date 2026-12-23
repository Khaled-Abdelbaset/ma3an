import { hasUnfinished, isPartnerPing, pingAttemptKey, pingErrorKey } from './logic';

describe('pingErrorKey', () => {
  it('says which limit was reached', () => {
    expect(pingErrorKey('rate_limited')).toBe('ping.err.rateLimited');
    expect(pingErrorKey('reminder_limit')).toBe('ping.err.reminderLimit');
  });

  it('maps the other codes and unknown failures', () => {
    expect(pingErrorKey('no_partner')).toBe('room.err.noPartner');
    expect(pingErrorKey('not_member')).toBe('room.err.notMember');
    expect(pingErrorKey('TypeError: Network request failed')).toBe('room.err.network');
    expect(pingErrorKey(undefined)).toBe('ping.err.generic');
  });
});

describe('hasUnfinished', () => {
  const done = { habit_id: 'h1', user_id: 'u', completed_at: '2026-12-23T08:00:00Z' };
  const half = { habit_id: 'h2', user_id: 'u', completed_at: null };

  it('is true while a due habit is not completed by that member', () => {
    expect(hasUnfinished('u', ['h1', 'h2'], [done, half])).toBe(true);
    expect(hasUnfinished('other', ['h1'], [done])).toBe(true);
  });

  it('is false when everything due is done, or nothing is due', () => {
    expect(hasUnfinished('u', ['h1'], [done, half])).toBe(false);
    expect(hasUnfinished('u', [], [])).toBe(false);
  });
});

describe('ping kinds', () => {
  it('knows the three partner pings', () => {
    expect(isPartnerPing('nudge_long')).toBe(true);
    expect(isPartnerPing('habit')).toBe(false);
    expect(isPartnerPing(null)).toBe(false);
  });

  it('keys an attempt by space, kind and person', () => {
    expect(pingAttemptKey('s', 'habit', 'u')).not.toBe(pingAttemptKey('s', 'habit', 'v'));
  });
});
