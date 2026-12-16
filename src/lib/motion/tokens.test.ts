import { CELEBRATE_RANGE, MAX_PARTICLES, easing, motion, spring } from './tokens';
import { motionPolicy, particleBudget, resolveDuration } from './reduced';

describe('tokens', () => {
  it('match the design spec', () => {
    expect(motion.fast).toBe(150);
    expect(motion.base).toBe(250);
    expect(motion.slow).toBe(450);
    expect(spring.soft).toMatchObject({ damping: 18, stiffness: 180 });
    expect(spring.bouncy).toMatchObject({ damping: 10, stiffness: 220 });
  });
  it('keep celebrate within 1.2 to 2 s and durations ordered', () => {
    expect(motion.celebrate).toBeGreaterThanOrEqual(CELEBRATE_RANGE.min);
    expect(motion.celebrate).toBeLessThanOrEqual(CELEBRATE_RANGE.max);
    expect(motion.fast).toBeLessThan(motion.base);
    expect(motion.base).toBeLessThan(motion.slow);
    expect(motion.slow).toBeLessThan(motion.celebrate);
  });
  it('give every easing four control points in 0..1', () => {
    for (const points of Object.values(easing)) {
      expect(points).toHaveLength(4);
      points.forEach((n) => {
        expect(n).toBeGreaterThanOrEqual(0);
        expect(n).toBeLessThanOrEqual(1);
      });
    }
  });
});

describe('reduced motion', () => {
  it('allows everything normally, with at most 60 particles', () => {
    expect(motionPolicy(false)).toEqual({
      reduced: false,
      transforms: true,
      loops: true,
      maxParticles: MAX_PARTICLES,
    });
    expect(MAX_PARTICLES).toBe(60);
  });
  it('allows short fades only when reduced', () => {
    expect(motionPolicy(true)).toEqual({
      reduced: true,
      transforms: false,
      loops: false,
      maxParticles: 0,
    });
  });
  it('keeps a duration, or shortens it to a quick fade', () => {
    expect(resolveDuration(450, false)).toBe(450);
    expect(resolveDuration(450, true)).toBeLessThanOrEqual(100);
    expect(resolveDuration(40, true)).toBe(40);
    expect(resolveDuration(-5, false)).toBe(0);
  });
  it('caps particles at 60 and drops them when reduced', () => {
    expect(particleBudget(200, false)).toBe(60);
    expect(particleBudget(24.7, false)).toBe(24);
    expect(particleBudget(-1, false)).toBe(0);
    expect(particleBudget(NaN, false)).toBe(0);
    expect(particleBudget(40, true)).toBe(0);
  });
});
