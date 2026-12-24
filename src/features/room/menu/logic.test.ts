import { NOTHING_NEW, parseUnread } from './logic';

describe('parseUnread', () => {
  it('reads each mark on its own', () => {
    expect(parseUnread({ chat: true, scheduled: false, secret: false })).toEqual({
      ...NOTHING_NEW,
      chat: true,
    });
    expect(parseUnread({ chat: false, scheduled: true, secret: false })).toEqual({
      ...NOTHING_NEW,
      scheduled: true,
    });
    expect(parseUnread({ chat: false, scheduled: false, secret: true })).toEqual({
      ...NOTHING_NEW,
      secret: true,
    });
  });

  it('shows no secret mark when the database does not know it yet', () => {
    expect(parseUnread({ chat: true, scheduled: true })).toEqual({
      chat: true,
      scheduled: true,
      secret: false,
    });
  });

  it('shows no mark for anything unreadable', () => {
    expect(parseUnread(null)).toEqual(NOTHING_NEW);
    expect(parseUnread('yes')).toEqual(NOTHING_NEW);
    expect(parseUnread({ chat: 'true', scheduled: 1, secret: {} })).toEqual(NOTHING_NEW);
  });
});
