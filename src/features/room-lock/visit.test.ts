import {
  appWentToBackground,
  enterRoomScreen,
  isUnlocked,
  keepRoomOpen,
  lockRoom,
  subscribeToVisit,
  unlockRoom,
} from './visit';

const leaveAndSettle = (leave: () => void) => {
  leave();
  jest.runAllTimers();
};

beforeEach(() => {
  jest.useFakeTimers();
  lockRoom();
});
afterEach(() => jest.useRealTimers());

it('keeps each person and Room apart', () => {
  unlockRoom('a', 'room');
  expect(isUnlocked('a', 'room')).toBe(true);
  expect(isUnlocked('b', 'room')).toBe(false);
  expect(isUnlocked('a', 'other')).toBe(false);
});

it('does not ask again between the screens of one visit', () => {
  const leaveBoard = enterRoomScreen();
  unlockRoom('a', 'room');
  leaveBoard();
  const leaveChat = enterRoomScreen();
  jest.runAllTimers();
  expect(isUnlocked('a', 'room')).toBe(true);
  leaveAndSettle(leaveChat);
});

it('locks on leaving the Room', () => {
  const leave = enterRoomScreen();
  unlockRoom('a', 'room');
  leaveAndSettle(leave);
  expect(isUnlocked('a', 'room')).toBe(false);
});

it('locks when the app goes to the background, and says so', () => {
  const heard = jest.fn();
  unlockRoom('a', 'room');
  const stop = subscribeToVisit(heard);
  appWentToBackground();
  expect(isUnlocked('a', 'room')).toBe(false);
  expect(heard).toHaveBeenCalledTimes(1);
  stop();
});

it('stays open behind a system window the Room opened', async () => {
  unlockRoom('a', 'room');
  await keepRoomOpen(async () => appWentToBackground());
  expect(isUnlocked('a', 'room')).toBe(true);
  appWentToBackground();
  expect(isUnlocked('a', 'room')).toBe(false);
});
