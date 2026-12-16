import {
  dhikrTypography,
  effectiveDelta,
  feedbackFor,
  misbahaProgress,
  remaining,
  shownCount,
  hapticFor,
  vibrationPattern,
} from './misbaha';

describe('effectiveDelta', () => {
  it('passes a normal change through', () => {
    expect(effectiveDelta(5, 1, 33)).toBe(1);
    expect(effectiveDelta(5, -1, 33)).toBe(-1);
  });
  it('clamps at the target and at zero', () => {
    expect(effectiveDelta(30, 10, 33)).toBe(3);
    expect(effectiveDelta(33, 1, 33)).toBe(0);
    expect(effectiveDelta(0, -1, 33)).toBe(0);
    expect(effectiveDelta(4, -10, 33)).toBe(-4);
  });
});

describe('feedbackFor', () => {
  it('is silent when nothing changed', () => {
    expect(feedbackFor(33, 33, 33)).toBeNull();
  });
  it('is light for a normal tap or an undo', () => {
    expect(feedbackFor(4, 5, 1000)).toBe('light');
    expect(feedbackFor(34, 33, 1000)).toBe('light');
  });
  it('is stronger on every 33', () => {
    expect(feedbackFor(32, 33, 1000)).toBe('milestone');
    expect(feedbackFor(65, 66, 1000)).toBe('milestone');
  });
  it('is the strongest at the target, even if it is not a multiple of 33', () => {
    expect(feedbackFor(99, 100, 100)).toBe('target');
    expect(feedbackFor(32, 33, 33)).toBe('target');
    expect(feedbackFor(95, 100, 100)).toBe('target');
  });
  it('does not buzz a milestone when undoing onto one', () => {
    expect(feedbackFor(34, 33, 1000)).toBe('light');
  });
});

describe('vibrationPattern', () => {
  it('gets longer with importance', () => {
    expect(vibrationPattern('light')).toBeLessThan(vibrationPattern('milestone') as number);
    expect(Array.isArray(vibrationPattern('target'))).toBe(true);
  });
  it('keeps the original patterns when the haptics module is missing', () => {
    expect(vibrationPattern('light')).toBe(12);
    expect(vibrationPattern('milestone')).toBe(70);
    expect(vibrationPattern('target')).toEqual([0, 120, 80, 220]);
  });
});

describe('hapticFor', () => {
  it('maps light, milestone and target to tap, heavy and success', () => {
    expect(hapticFor('light')).toBe('tap');
    expect(hapticFor('milestone')).toBe('heavy');
    expect(hapticFor('target')).toBe('success');
  });
});

describe('shownCount', () => {
  it('adds unsent taps to the saved count within 0..target', () => {
    expect(shownCount(10, 5, 100)).toBe(15);
    expect(shownCount(98, 5, 100)).toBe(100);
    expect(shownCount(2, -5, 100)).toBe(0);
  });
});

describe('misbahaProgress and remaining', () => {
  it('is a 0..1 ratio, empty for a zero target', () => {
    expect(misbahaProgress(33, 100)).toBe(0.33);
    expect(misbahaProgress(150, 100)).toBe(1);
    expect(misbahaProgress(-2, 100)).toBe(0);
    expect(misbahaProgress(5, 0)).toBe(0);
  });
  it('counts taps left and never goes below zero', () => {
    expect(remaining(30, 100)).toBe(70);
    expect(remaining(120, 100)).toBe(0);
  });
});

describe('dhikrTypography', () => {
  it('shows short phrases large and long ones smaller', () => {
    expect(dhikrTypography('سبحان الله').fontSize).toBe(36);
    expect(dhikrTypography('سبحان الله وبحمده سبحان الله العظيم').fontSize).toBe(30);
    expect(dhikrTypography('x'.repeat(200)).fontSize).toBe(21);
  });
  it('keeps a tall line box for Arabic marks', () => {
    const { fontSize, lineHeight } = dhikrTypography('سبحان الله');
    expect(lineHeight / fontSize).toBeGreaterThanOrEqual(1.5);
  });
});
