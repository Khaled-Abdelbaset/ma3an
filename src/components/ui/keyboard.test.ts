import { revealOffset } from './keyboard';

describe('revealOffset', () => {
  it('leaves a visible field alone', () => {
    expect(revealOffset(200, 56, 0, 600)).toBeNull();
  });
  it('scrolls down when the field is under the keyboard', () => {
    // viewport 300 high, field at 400..456: bottom edge + margin = 480 -> scroll to 180
    expect(revealOffset(400, 56, 0, 300)).toBe(180);
  });
  it('scrolls up when the field is above the visible area', () => {
    expect(revealOffset(100, 56, 300, 300)).toBe(76);
  });
  it('never scrolls to a negative offset', () => {
    expect(revealOffset(10, 56, 50, 300)).toBe(0);
  });
});
