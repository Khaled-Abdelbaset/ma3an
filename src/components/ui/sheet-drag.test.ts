import { closesOnRelease, dragOffset } from './sheet-drag';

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
