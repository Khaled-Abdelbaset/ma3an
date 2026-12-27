import { dragPosition, halfOffset, settle } from './sheet-drag';

describe('halfOffset', () => {
  it('gives a tall sheet a stop that covers half the window', () => {
    expect(halfOffset(680, 800)).toBe(280);
  });

  it('gives none to a short sheet, or one barely over half', () => {
    expect(halfOffset(300, 800)).toBeNull();
    expect(halfOffset(500, 800)).toBeNull();
  });
});

describe('dragPosition', () => {
  it('moves exactly as far as the finger, from full or from half', () => {
    expect(dragPosition(0, 100, false)).toBe(100);
    expect(dragPosition(280, -100, false)).toBe(180);
  });

  it('never goes above full height', () => {
    expect(dragPosition(0, -50, false)).toBe(0);
    expect(dragPosition(280, -500, false)).toBe(0);
  });

  it('gives only a little when the sheet must stay open', () => {
    expect(dragPosition(0, 100, true)).toBe(20);
  });
});

describe('settle, short sheet', () => {
  const base = { velocityY: 0, from: 'full', half: null, sheetHeight: 400, held: false } as const;

  it('springs back when let go early', () => {
    expect(settle({ ...base, position: 60 })).toBe('full');
  });

  it('closes after a long enough pull', () => {
    expect(settle({ ...base, position: 130 })).toBe('close');
  });

  it('asks for less of a shorter sheet', () => {
    expect(settle({ ...base, position: 70, sheetHeight: 200 })).toBe('close');
  });

  it('closes on a fast flick, but not on a tiny twitch', () => {
    expect(settle({ ...base, position: 30, velocityY: 1500 })).toBe('close');
    expect(settle({ ...base, position: 5, velocityY: 2000 })).toBe('full');
  });

  it('stays when the finger is on its way back up', () => {
    expect(settle({ ...base, position: 200, velocityY: -600 })).toBe('full');
  });

  it('never closes a sheet that must stay open', () => {
    expect(settle({ ...base, position: 500, velocityY: 3000, held: true })).toBe('full');
  });
});

describe('settle, tall sheet', () => {
  const full = { velocityY: 0, from: 'full', half: 280, sheetHeight: 680, held: false } as const;
  const half = { ...full, from: 'half' } as const;

  it('rests half way when let go around the middle of the screen', () => {
    expect(settle({ ...full, position: 180 })).toBe('half');
    expect(settle({ ...full, position: 340 })).toBe('half');
  });

  it('goes back to full when barely pulled', () => {
    expect(settle({ ...full, position: 100 })).toBe('full');
  });

  it('closes when pulled well below half', () => {
    expect(settle({ ...full, position: 410 })).toBe('close');
    expect(settle({ ...half, position: 410 })).toBe('close');
  });

  it('flicks down one stop at a time', () => {
    expect(settle({ ...full, position: 60, velocityY: 1500 })).toBe('half');
    expect(settle({ ...half, position: 320, velocityY: 1500 })).toBe('close');
  });

  it('opens fully on a flick up from half', () => {
    expect(settle({ ...half, position: 250, velocityY: -900 })).toBe('full');
  });

  it('returns to half when a pull below it turns back up', () => {
    expect(settle({ ...half, position: 420, velocityY: -500 })).toBe('half');
  });

  it('opens fully when dragged slowly from half past the middle of the step', () => {
    expect(settle({ ...half, position: 120 })).toBe('full');
  });
});
