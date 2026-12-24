import { foldSize } from './fold-size';

describe('foldSize', () => {
  it('takes what the content measures', () => {
    expect(foldSize(0, 88)).toBe(88);
    expect(foldSize(88, 120)).toBe(120);
  });

  it('keeps the last size when the closed fold measures nothing', () => {
    expect(foldSize(88, 0)).toBe(88);
  });
});
