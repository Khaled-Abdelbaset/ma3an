import { notificationParams, notificationPath, spaceIdFromNotificationData } from './routing';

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

describe('notificationPath', () => {
  it('opens the chat for a message and the Room home for a ping', () => {
    expect(notificationPath({ spaceId: ID, room: '1' })).toBe('/spaces/[id]/room-chat');
    expect(notificationPath({ spaceId: ID, room: '1', ping: '1' })).toBe('/spaces/[id]/room');
  });
  it('opens the Received tab for a scheduled message, not the chat', () => {
    const data = { spaceId: ID, room: '1', scheduled: '1' };
    expect(notificationPath(data)).toBe('/spaces/[id]/room-scheduled');
    expect(notificationParams(data, ID)).toEqual({ id: ID, tab: 'received' });
    expect(notificationParams({ spaceId: ID, room: '1' }, ID)).toEqual({ id: ID });
  });
  it('opens the space for anything else', () => {
    expect(notificationPath({ spaceId: ID })).toBe('/spaces/[id]');
    expect(notificationPath(null)).toBe('/spaces/[id]');
  });
});
