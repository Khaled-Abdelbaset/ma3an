import { roomStep, type RoomFacts, type Wrap } from './room-steps';

const base: RoomFacts = {
  me: 'ali',
  ownerId: 'ali',
  partnerId: 'bee',
  partnerKey: 'kb',
  switched: false,
  epoch: 0,
  keyStale: false,
  hasKey: false,
  sealOld: false,
  wraps: [],
};

const toBee: Wrap = { userId: 'bee', senderId: 'ali', senderKey: 'ka', recipientKey: 'kb' };

describe('what the Room key gate does', () => {
  it("asks the Room's maker first, and only them", () => {
    expect(roomStep(base)).toBe('ask');
    expect(roomStep({ ...base, me: 'bee', partnerId: 'ali' })).toBe('none');
  });

  it('waits for a partner who has a phone key', () => {
    expect(roomStep({ ...base, partnerKey: null })).toBe('none');
    expect(roomStep({ ...base, partnerId: null })).toBe('none');
  });

  it('switches once the partner has the key', () => {
    const wrapped = { ...base, epoch: 1, hasKey: true, wraps: [toBee] };
    expect(roomStep(wrapped)).toBe('switch');
    expect(roomStep({ ...wrapped, switched: true })).toBe('none');
    expect(roomStep({ ...wrapped, switched: true, sealOld: true })).toBe('convert');
  });

  it('asks again for a new phone, but not the one who received the key', () => {
    const done = { ...base, epoch: 1, hasKey: true, switched: true, wraps: [toBee] };
    expect(roomStep({ ...done, partnerKey: 'kb2' })).toBe('ask');
    // Bee looks at Ali, who sent the wrap with the key they still have.
    const bee = { ...done, me: 'bee', partnerId: 'ali', partnerKey: 'ka' };
    expect(roomStep(bee)).toBe('none');
    expect(roomStep({ ...bee, partnerKey: 'ka2' })).toBe('ask');
  });

  it('waits without the key, and makes a new one after someone left', () => {
    expect(roomStep({ ...base, epoch: 1, switched: true })).toBe('waiting');
    const left = { ...base, epoch: 1, switched: true, keyStale: true, partnerId: null };
    expect(roomStep({ ...left, hasKey: true })).toBe('rotate');
    expect(roomStep(left)).toBe('waiting');
  });
});
