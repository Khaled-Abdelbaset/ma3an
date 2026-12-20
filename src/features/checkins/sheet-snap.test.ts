import { dragHeight, nextOnTap, settleSnap, sheetOwnsDrag, snapPoints } from './sheet-snap';

const points = snapPoints(800, 100, 200);

describe('snapPoints', () => {
  it('is about 10% / 66% / under the top bar', () => {
    expect(points).toEqual({ collapsed: 80, mid: 528, full: 700 });
  });

  it('keeps the top area visible when it is tall', () => {
    const tall = snapPoints(800, 100, 400);
    expect(tall.mid).toBe(392);
    expect(tall.collapsed).toBeLessThanOrEqual(tall.mid);
  });

  it('never goes negative on a tiny screen', () => {
    const tiny = snapPoints(0, 0, 0);
    expect(tiny).toEqual({ collapsed: 0, mid: 0, full: 0 });
  });
});

describe('settleSnap', () => {
  it('goes to the closest stop on a slow release', () => {
    expect(settleSnap(100, 0, points, 'mid')).toBe('collapsed');
    expect(settleSnap(500, 0.1, points, 'full')).toBe('mid');
    expect(settleSnap(690, 0, points, 'mid')).toBe('full');
  });

  it('moves one stop per fling, in its direction', () => {
    expect(settleSnap(400, 1.5, points, 'mid')).toBe('collapsed');
    expect(settleSnap(400, -1.5, points, 'mid')).toBe('full');
    expect(settleSnap(400, 1.5, points, 'collapsed')).toBe('collapsed');
    expect(settleSnap(400, -1.5, points, 'full')).toBe('full');
  });
});

describe('dragHeight', () => {
  it('follows the finger inside the range', () => {
    expect(dragHeight(528, 100, points)).toBe(428);
  });

  it('resists past the ends', () => {
    expect(dragHeight(80, 100, points)).toBe(80 - 25);
    expect(dragHeight(700, -100, points)).toBe(725);
  });
});

describe('sheetOwnsDrag', () => {
  it('always owns it below full', () => {
    expect(sheetOwnsDrag('mid', -10, 0)).toBe(true);
    expect(sheetOwnsDrag('collapsed', 10, 0)).toBe(true);
  });

  it('leaves the list its own scrolling at full', () => {
    expect(sheetOwnsDrag('full', -10, 0)).toBe(false);
    expect(sheetOwnsDrag('full', 10, 120)).toBe(false);
    expect(sheetOwnsDrag('full', 10, 0)).toBe(true);
  });
});

describe('nextOnTap', () => {
  it('toggles open and closed', () => {
    expect(nextOnTap('collapsed')).toBe('mid');
    expect(nextOnTap('mid')).toBe('collapsed');
    expect(nextOnTap('full')).toBe('collapsed');
  });
});
