import {
  PHOTO_STEPS,
  clockParts,
  isMediaKind,
  isSoundId,
  loudness,
  megabytes,
  nextSpeed,
  photoPath,
  resizeFor,
  stampInBox,
  storageLevel,
  toBars,
  voicePath,
} from './logic';
import { clampPan, clampZoom } from './zoom';

describe('the time and ticks', () => {
  it('are inside the box of a voice note; a picture and a sound have none', () => {
    expect(stampInBox('voice', false)).toBe(true);
    expect(stampInBox('sound', false)).toBe(false);
    expect(stampInBox('voice', true)).toBe(true);
    expect(stampInBox('photo', false)).toBe(false);
    expect(stampInBox('photo', true)).toBe(true);
  });
});

describe('media paths', () => {
  it('are <space>/<kind>/<id>, as the storage policy expects', () => {
    expect(photoPath('s', 'p')).toBe('s/photo/p.jpg');
    expect(photoPath('s', 'p', true)).toBe('s/photo/p_thumb.jpg');
    expect(voicePath('s', 'v')).toBe('s/voice/v.m4a');
  });
});

describe('kinds and sounds', () => {
  it('knows its own', () => {
    expect(isMediaKind('photo')).toBe(true);
    expect(isMediaKind('sticker')).toBe(false);
    expect(isSoundId('heartbeat')).toBe(true);
    expect(isSoundId('airhorn')).toBe(false);
  });
});

describe('photo resizing', () => {
  it('limits the longer side and never enlarges', () => {
    expect(resizeFor(4000, 3000, 1600)).toEqual({ width: 1600 });
    expect(resizeFor(3000, 4000, 1600)).toEqual({ height: 1600 });
    expect(resizeFor(800, 600, 1600)).toBeNull();
  });

  it('gets smaller at every step', () => {
    PHOTO_STEPS.slice(1).forEach((step, i) => {
      expect(step.side * step.quality).toBeLessThan(PHOTO_STEPS[i].side * PHOTO_STEPS[i].quality);
    });
  });
});

describe('waveform', () => {
  it('turns decibels into 0 to 100', () => {
    expect(loudness(-160)).toBe(0);
    expect(loudness(-30)).toBe(50);
    expect(loudness(3)).toBe(100);
    expect(loudness(Number.NaN)).toBe(0);
  });

  it('keeps the loudest of each stretch, at the asked number of bars', () => {
    expect(toBars([1, 9, 3, 4], 2)).toEqual([9, 4]);
    expect(toBars([5], 3)).toEqual([5, 5, 5]);
    expect(toBars([], 3)).toEqual([]);
    expect(toBars(Array.from({ length: 1200 }, () => 10))).toHaveLength(32);
  });
});

describe('player', () => {
  it('cycles the speeds', () => {
    expect([1, 1.5, 2].map(nextSpeed)).toEqual([1.5, 2, 1]);
  });

  it('splits a length into minutes and seconds', () => {
    expect(clockParts(65_400)).toEqual({ minutes: 1, seconds: 5 });
    expect(clockParts(-5)).toEqual({ minutes: 0, seconds: 0 });
  });
});

describe('storage', () => {
  it('warns at 80 % and is full at 100 %', () => {
    expect(storageLevel(79)).toBe('ok');
    expect(storageLevel(80)).toBe('warn');
    expect(storageLevel(100)).toBe('full');
  });

  it('shows megabytes with one decimal', () => {
    expect(megabytes(0)).toBe(0);
    expect(megabytes(1)).toBe(0.1);
    expect(megabytes(1.54 * 1024 * 1024)).toBe(1.5);
  });
});

describe('zoom', () => {
  it('stays between 1 and 4 and never drags past the edge', () => {
    expect(clampZoom(0.2)).toBe(1);
    expect(clampZoom(9)).toBe(4);
    expect(clampPan(500, 2, 400)).toBe(200);
    expect(clampPan(-500, 1, 400)).toBe(0);
  });
});
