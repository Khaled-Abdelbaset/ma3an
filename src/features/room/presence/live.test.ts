import { joinPresence, type PresenceChannel } from './api';
import { announceRecording, announceTyping, connectPresence, partnerLive } from './live';

jest.mock('./api', () => ({ joinPresence: jest.fn() }));

const channel = (): jest.Mocked<PresenceChannel> => ({
  typing: jest.fn(),
  recording: jest.fn(),
  leave: jest.fn(),
});

it('keeps what the channel says until it is left, and ignores a left one', () => {
  const first = channel();
  jest.mocked(joinPresence).mockReturnValueOnce(first);
  const leave = connectPresence('room', 'me', 'them', true);
  const { onState } = jest.mocked(joinPresence).mock.calls[0][4];

  onState(true, true);
  expect(partnerLive()).toEqual({ spaceId: 'room', online: true, recording: true });
  announceTyping();
  announceTyping();
  expect(first.typing).toHaveBeenCalledTimes(1);

  leave();
  expect(first.leave).toHaveBeenCalled();
  onState(true, false);
  expect(partnerLive()).toEqual({ spaceId: null, online: false, recording: false });
});

it('says it is recording again on a channel joined meanwhile', () => {
  announceRecording(true);
  const next = channel();
  jest.mocked(joinPresence).mockReturnValueOnce(next);
  const leave = connectPresence('room', 'me', 'them', true);
  expect(next.recording).toHaveBeenCalledWith(true);
  announceRecording(false);
  expect(next.recording).toHaveBeenLastCalledWith(false);
  leave();
});
