import { BAR_WIDTH, barHeight, barsFor, liveBars, WAVE_HEIGHT } from './waveform';

describe('the recording bars', () => {
  it('is a dot for silence and never taller than the track', () => {
    expect(barHeight(0)).toBe(BAR_WIDTH);
    expect(barHeight(100)).toBe(WAVE_HEIGHT);
    expect(barHeight(250)).toBe(WAVE_HEIGHT);
    expect(barHeight(70)).toBeGreaterThan(barHeight(30));
  });

  it('fills the width it is given', () => {
    expect(barsFor(0)).toBe(0);
    expect(barsFor(2.5)).toBe(1);
    expect(barsFor(270)).toBe(60);
  });

  it('puts the newest sample last and keeps each sample its place', () => {
    expect(liveBars([10, 20], 3)).toEqual([
      { index: -1, level: 0 },
      { index: 0, level: 10 },
      { index: 1, level: 20 },
    ]);
    expect(liveBars([10, 20, 30, 40], 3).map((bar) => bar.index)).toEqual([1, 2, 3]);
  });
});
