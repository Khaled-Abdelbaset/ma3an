import { popupSeen } from './popup';

jest.mock('@react-native-async-storage/async-storage', () => ({}));

it('is due once per date per day', () => {
  const first = popupSeen(null, '2027-03-01', ['a', 'b']);
  expect(first.due).toBe(true);
  expect(popupSeen(first.next, '2027-03-01', ['a', 'b']).due).toBe(false);
  expect(popupSeen(first.next, '2027-03-01', ['b']).due).toBe(false);
  // Another date added the same day, and the same date a year on.
  expect(popupSeen(first.next, '2027-03-01', ['a', 'c']).due).toBe(true);
  expect(popupSeen(first.next, '2028-03-01', ['a']).due).toBe(true);
});
