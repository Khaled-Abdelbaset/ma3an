import { targetLoweringImpact } from './target-impact';

describe('targetLoweringImpact', () => {
  it('warns with the highest count when the goal drops below it', () => {
    expect(targetLoweringImpact(100, 50, [100])).toEqual({
      warn: true,
      highest: 100,
      newTarget: 50,
      cutCount: 1,
    });
  });

  it('counts every person who would be cut and ignores the ones who would not', () => {
    expect(targetLoweringImpact(100, 50, [100, 70, 20])).toEqual({
      warn: true,
      highest: 100,
      newTarget: 50,
      cutCount: 2,
    });
  });

  it('does not warn when the goal is raised or unchanged', () => {
    expect(targetLoweringImpact(50, 200, [50])).toEqual({ warn: false });
    expect(targetLoweringImpact(50, 50, [50])).toEqual({ warn: false });
  });

  it('does not warn when nobody is above the new goal', () => {
    expect(targetLoweringImpact(100, 50, [50, 10])).toEqual({ warn: false });
    expect(targetLoweringImpact(100, 50, [])).toEqual({ warn: false });
  });
});
