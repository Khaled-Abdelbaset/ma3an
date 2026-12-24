import { NOTHING_NEW, parseUnread } from './logic';

describe('parseUnread', () => {
  it('reads both marks', () => {
    expect(parseUnread({ chat: true, scheduled: false })).toEqual({ chat: true, scheduled: false });
    expect(parseUnread({ chat: false, scheduled: true })).toEqual({ chat: false, scheduled: true });
  });

  it('shows no mark for anything unreadable', () => {
    expect(parseUnread(null)).toEqual(NOTHING_NEW);
    expect(parseUnread('yes')).toEqual(NOTHING_NEW);
    expect(parseUnread({ chat: 'true', scheduled: 1 })).toEqual(NOTHING_NEW);
  });
});
