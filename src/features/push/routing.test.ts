import { notificationParams, notificationPath, spaceIdFromNotificationData } from './routing';

const ID = '0b9b3d0e-5a54-4e5b-9d1c-3f2b8a1c4d5e';
const SECRET = '1b9b3d0e-5a54-4e5b-9d1c-3f2b8a1c4d5e';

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
    // A push that names no arrival (or a malformed one) opens the newest.
    const opened = { id: ID, tab: 'received', open: 'new' };
    expect(notificationParams(data, ID)).toEqual(opened);
    expect(notificationParams({ ...data, arrival: '../x' }, ID)).toEqual(opened);
    expect(notificationParams({ ...data, arrival: SECRET }, ID)).toEqual({
      ...opened,
      open: SECRET,
    });
    expect(notificationParams({ spaceId: ID, room: '1' }, ID)).toEqual({ id: ID });
  });
  it('opens the Room home with that secret over it', () => {
    const data = { spaceId: ID, room: '1', secret: SECRET };
    expect(notificationPath(data)).toBe('/spaces/[id]/room');
    expect(notificationParams(data, ID)).toEqual({ id: ID, secret: SECRET });
  });
  it('opens only the Room home when the secret id is malformed', () => {
    const data = { spaceId: ID, room: '1', secret: '../profile' };
    expect(notificationPath(data)).toBe('/spaces/[id]/room');
    expect(notificationParams(data, ID)).toEqual({ id: ID });
  });
  it('opens the sit-down for its push and reminders', () => {
    expect(notificationPath({ spaceId: ID, room: '1', sitdown: '1' })).toBe(
      '/spaces/[id]/room-sitdown',
    );
  });
  it('opens the space for anything else', () => {
    expect(notificationPath({ spaceId: ID })).toBe('/spaces/[id]');
    expect(notificationPath(null)).toBe('/spaces/[id]');
  });
});
