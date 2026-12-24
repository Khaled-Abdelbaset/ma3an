import { NO_DRAG, closesOnRelease, dragOffset, trackDrag } from './sheet-drag';

describe('trackDrag', () => {
  it('follows the finger from the first step when the list is at the top', () => {
    const first = trackDrag(NO_DRAG, 8, 0, false);
    expect(first.distance).toBe(0);
    expect(trackDrag(first, 58, 0, false).distance).toBe(50);
  });

  it('leaves the sheet alone while the list is scrolled', () => {
    expect(trackDrag(NO_DRAG, 200, 120, false)).toEqual(NO_DRAG);
  });

  it('starts from where the list reached its top, not from where the finger landed', () => {
    const scrolling = trackDrag(NO_DRAG, 100, 40, false);
    const arrived = trackDrag(scrolling, 140, 0, false);
    expect(arrived.distance).toBe(0);
    expect(trackDrag(arrived, 170, 0, false).distance).toBe(30);
  });

  it('never pushes the sheet above its place', () => {
    const first = trackDrag(NO_DRAG, 40, 0, false);
    expect(trackDrag(first, 10, 0, false).distance).toBe(0);
  });

  it('moves from the handle even when the list is scrolled', () => {
    const first = trackDrag(NO_DRAG, 8, 300, true);
    expect(trackDrag(first, 68, 300, true).distance).toBe(60);
  });
});

describe('dragOffset', () => {
  it('gives only a little when the sheet must stay open', () => {
    expect(dragOffset(100, false)).toBe(100);
    expect(dragOffset(100, true)).toBe(20);
  });
});

describe('closesOnRelease', () => {
  const base = { velocityY: 0, sheetHeight: 600, held: false };

  it('springs back when let go early', () => {
    expect(closesOnRelease({ ...base, distance: 60 })).toBe(false);
  });

  it('closes after a long enough pull', () => {
    expect(closesOnRelease({ ...base, distance: 130 })).toBe(true);
  });

  it('asks for less of a short sheet', () => {
    expect(closesOnRelease({ ...base, distance: 70, sheetHeight: 200 })).toBe(true);
  });

  it('closes on a fast flick', () => {
    expect(closesOnRelease({ ...base, distance: 30, velocityY: 1500 })).toBe(true);
  });

  it('ignores a tiny quick twitch', () => {
    expect(closesOnRelease({ ...base, distance: 5, velocityY: 2000 })).toBe(false);
  });

  it('ignores a flick that only scrolled the list', () => {
    expect(closesOnRelease({ ...base, distance: 0, velocityY: 3000 })).toBe(false);
  });

  it('stays when the finger is on its way back up', () => {
    expect(closesOnRelease({ ...base, distance: 200, velocityY: -600 })).toBe(false);
  });

  it('never closes a sheet that must stay open', () => {
    expect(closesOnRelease({ ...base, distance: 500, velocityY: 3000, held: true })).toBe(false);
  });
});
