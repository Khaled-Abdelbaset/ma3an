import {
  isHere,
  isRecording,
  mayAnnounceTyping,
  partnerState,
  presenceTopic,
  TYPING_EVERY_MS,
} from './logic';

it('names the channel after the Room, as the policies expect', () => {
  expect(presenceTopic('abc')).toBe('presence:abc');
});

it('announces typing at most once per three seconds', () => {
  expect(mayAnnounceTyping(0, 10_000)).toBe(true);
  expect(mayAnnounceTyping(10_000, 10_000 + TYPING_EVERY_MS - 1)).toBe(false);
  expect(mayAnnounceTyping(10_000, 10_000 + TYPING_EVERY_MS)).toBe(true);
});

it('knows who is here from the presence state', () => {
  expect(isHere({ b: [{}] }, 'b')).toBe(true);
  expect(isHere({ b: [] }, 'b')).toBe(false);
  expect(isHere({ a: [{}] }, 'b')).toBe(false);
  expect(isHere({ a: [{}] }, undefined)).toBe(false);
});

it('knows who is recording from the presence state', () => {
  expect(isRecording({ b: [{ recording: false }, { recording: true }] }, 'b')).toBe(true);
  expect(isRecording({ b: [{}] }, 'b')).toBe(false);
  expect(isRecording({ a: [{ recording: true }] }, 'b')).toBe(false);
});

it('says recording, then typing, then online', () => {
  expect(partnerState(true, true, true)).toBe('recording');
  expect(partnerState(true, true, false)).toBe('typing');
  expect(partnerState(false, true, false)).toBe('typing');
  expect(partnerState(true, false, false)).toBe('online');
  expect(partnerState(false, false, false)).toBeNull();
});
