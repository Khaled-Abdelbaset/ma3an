import { opensRoom, spaceIdFromNotificationData } from './routing';

const ID = '0b9b3d0e-5a54-4e5b-9d1c-3f2b8a1c4d5e';

describe('spaceIdFromNotificationData', () => {
  it('returns a valid space id', () => {
    expect(spaceIdFromNotificationData({ spaceId: ID, habitId: 'x' })).toBe(ID);
  });
  it('ignores anything else', () => {
    expect(spaceIdFromNotificationData(null)).toBeNull();
    expect(spaceIdFromNotificationData('x')).toBeNull();
    expect(spaceIdFromNotificationData({})).toBeNull();
    expect(spaceIdFromNotificationData({ spaceId: '../profile' })).toBeNull();
    expect(spaceIdFromNotificationData({ spaceId: 5 })).toBeNull();
  });
});

describe('opensRoom', () => {
  it('is true only for a message push', () => {
    expect(opensRoom({ spaceId: ID, room: '1' })).toBe(true);
    expect(opensRoom({ spaceId: ID })).toBe(false);
    expect(opensRoom(null)).toBe(false);
  });
});
