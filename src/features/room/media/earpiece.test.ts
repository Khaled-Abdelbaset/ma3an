import { createEarpiece } from './earpiece';

jest.mock('../../../../modules/proximity-audio', () => ({ ProximityAudio: null }));

function fakeNative() {
  return { start: jest.fn(async () => undefined), stop: jest.fn(async () => undefined) };
}

describe('the earpiece', () => {
  it('listens while a voice sounds and lets go when it stops', () => {
    const native = fakeNative();
    const player = {};
    const earpiece = createEarpiece(native, player);
    earpiece.set(true);
    earpiece.set(true);
    expect(native.start).toHaveBeenCalledTimes(1);
    expect(native.start).toHaveBeenCalledWith(player);
    earpiece.set(false);
    earpiece.release();
    expect(native.stop).toHaveBeenCalledTimes(1);
  });

  it('is not switched off by the voice that the next one stopped', () => {
    const native = fakeNative();
    const first = createEarpiece(native, {});
    const second = createEarpiece(native, {});
    first.set(true);
    second.set(true);
    first.set(false);
    first.release();
    expect(native.stop).not.toHaveBeenCalled();
    second.release();
    expect(native.stop).toHaveBeenCalledTimes(1);
  });

  it('does nothing for a voice that never sounded', () => {
    const native = fakeNative();
    createEarpiece(native, {}).release();
    expect(native.stop).not.toHaveBeenCalled();
  });

  it('stays quiet in a build without the module, or when the call fails', () => {
    expect(() => createEarpiece(null, {}).set(true)).not.toThrow();
    const native = fakeNative();
    native.start.mockRejectedValueOnce(new Error('released'));
    const earpiece = createEarpiece(native, {});
    expect(() => earpiece.set(true)).not.toThrow();
    earpiece.release();
  });
});
