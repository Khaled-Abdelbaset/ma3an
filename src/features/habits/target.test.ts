import {
  canStep,
  DEFAULT_TARGET,
  QUICK_TARGETS,
  stepFromText,
  stepSize,
  stepTarget,
} from './target';
import { COUNTER_MAX, COUNTER_MIN } from './validation';

describe('stepSize', () => {
  it('grows with the goal', () => {
    expect(stepSize(33)).toBe(1);
    expect(stepSize(100)).toBe(10);
    expect(stepSize(1000)).toBe(100);
  });
});

describe('stepTarget', () => {
  it('steps by one below 100', () => {
    expect(stepTarget(33, 1)).toBe(34);
    expect(stepTarget(33, -1)).toBe(32);
  });
  it('steps by the tier it moves into when going down', () => {
    expect(stepTarget(100, -1)).toBe(99);
    expect(stepTarget(1000, -1)).toBe(990);
    expect(stepTarget(99, 1)).toBe(100);
    expect(stepTarget(100, 1)).toBe(110);
  });
  it('stays inside the allowed range', () => {
    expect(stepTarget(COUNTER_MIN, -1)).toBe(COUNTER_MIN);
    expect(stepTarget(COUNTER_MAX, 1)).toBe(COUNTER_MAX);
    expect(stepTarget(COUNTER_MAX - 50, 1)).toBe(COUNTER_MAX);
  });
});

describe('stepFromText', () => {
  it('reads Arabic digits', () => {
    expect(stepFromText('٣٣', 1)).toBe(34);
  });
  it('starts from the default when empty or invalid', () => {
    expect(stepFromText('', 1)).toBe(DEFAULT_TARGET);
    expect(stepFromText('abc', -1)).toBe(DEFAULT_TARGET);
  });
  it('pulls an out-of-range number back in', () => {
    expect(stepFromText('1', 1)).toBe(COUNTER_MIN + 1);
    expect(stepFromText('99999999', -1)).toBeLessThanOrEqual(COUNTER_MAX);
  });
});

describe('canStep', () => {
  it('blocks at the edges only', () => {
    expect(canStep(String(COUNTER_MIN), -1)).toBe(false);
    expect(canStep(String(COUNTER_MAX), 1)).toBe(false);
    expect(canStep('33', -1)).toBe(true);
    expect(canStep('', -1)).toBe(true);
  });
});

it('offers the common tasbeeh goals', () => {
  expect([...QUICK_TARGETS]).toEqual([33, 100, 1000]);
});
