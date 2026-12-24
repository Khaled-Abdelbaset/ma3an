import { isForOpenRoom, setOpenRoom, showSecretsOf } from './active-room';

const chat = { spaceId: 's', room: '1' };
const secret = { spaceId: 's', room: '1', secret: 'x' };

afterEach(() => setOpenRoom(null));

it('holds back a chat message only while its chat is open', () => {
  expect(isForOpenRoom(chat)).toBe(false);
  setOpenRoom('s');
  expect(isForOpenRoom(chat)).toBe(true);
  expect(isForOpenRoom({ ...chat, ping: '1' })).toBe(false);
  expect(isForOpenRoom({ ...chat, spaceId: 'other' })).toBe(false);
});

it('announces a secret over the chat, but not where its mark is on screen', () => {
  setOpenRoom('s');
  expect(isForOpenRoom(secret)).toBe(false);
  const leave = showSecretsOf('s');
  expect(isForOpenRoom(secret)).toBe(true);
  leave();
  expect(isForOpenRoom(secret)).toBe(false);
});

it('keeps holding back when the next screen opens before the last one is left', () => {
  const leaveHome = showSecretsOf('s');
  const leaveList = showSecretsOf('s');
  leaveHome();
  leaveHome();
  expect(isForOpenRoom(secret)).toBe(true);
  leaveList();
  expect(isForOpenRoom(secret)).toBe(false);
});
