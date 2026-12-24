import {
  CANCEL_DISTANCE,
  dragDecision,
  dragProgress,
  LOCK_DISTANCE,
  reachedLimit,
  releaseDecision,
  TAP_MS,
} from './hold-gesture';

describe('sliding while holding the mic', () => {
  it('does nothing for a small wobble', () => {
    expect(dragDecision(-20, -15)).toBe('none');
  });

  it('cancels to the left and locks upward', () => {
    expect(dragDecision(-CANCEL_DISTANCE, 0)).toBe('cancel');
    expect(dragDecision(0, -LOCK_DISTANCE)).toBe('lock');
  });

  it('ignores the other directions', () => {
    expect(dragDecision(200, 0)).toBe('none');
    expect(dragDecision(0, 200)).toBe('none');
  });

  it('follows the longer direction of a slanted slide', () => {
    expect(dragDecision(-150, -100)).toBe('cancel');
    expect(dragDecision(-100, -150)).toBe('lock');
  });

  it('reports progress between 0 and 1', () => {
    expect(dragProgress(10, 10)).toEqual({ cancel: 0, lock: 0 });
    expect(dragProgress(-CANCEL_DISTANCE / 2, -500)).toEqual({ cancel: 0.5, lock: 1 });
  });
});

describe('letting go', () => {
  it('reads a short press as a tap', () => {
    expect(releaseDecision(TAP_MS - 1, null, 1000)).toBe('tap');
    expect(releaseDecision(TAP_MS - 1, 200, 1000)).toBe('tap');
  });

  it('drops a recording that is too short or never started', () => {
    expect(releaseDecision(900, 700, 1000)).toBe('short');
    expect(releaseDecision(900, null, 1000)).toBe('short');
  });

  it('sends the rest', () => {
    expect(releaseDecision(1500, 1200, 1000)).toBe('send');
  });
});

describe('the limits', () => {
  const limits = { maxMs: 120_000, maxBytes: 700 * 1024 };

  it('stops at the longest length and just under the biggest size', () => {
    expect(reachedLimit(119_000, 400_000, limits)).toBe(false);
    expect(reachedLimit(120_000, 0, limits)).toBe(true);
    expect(reachedLimit(5000, 695 * 1024, limits)).toBe(true);
  });
});
