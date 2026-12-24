import { canOpen, secretLine, secretSeconds, secretState, showForMs } from './logic';

const AT = '2026-12-24T10:00:00.000Z';
const T = Date.parse(AT);
const sealed = { opened_at: null, wiped_at: null };
const opened = { opened_at: AT, wiped_at: null };
const seen = { opened_at: AT, wiped_at: AT };
const removed = { opened_at: null, wiped_at: AT };

describe('secretSeconds', () => {
  it('reads the mode from the item id', () => {
    expect(secretSeconds('once')).toBeNull();
    expect(secretSeconds('timer-3')).toBe(3);
    expect(secretSeconds('timer-10')).toBe(10);
  });
});

describe('secretState', () => {
  it('is sent until opened, however long that takes', () => {
    expect(secretState(sealed, null, T + 1e9)).toBe('sent');
  });

  it('keeps a view-once text two minutes after opening, then it is expired', () => {
    expect(secretState(opened, null, T + 119_999)).toBe('opened');
    expect(secretState(opened, null, T + 120_000)).toBe('expired');
  });

  it('keeps a timer text its seconds and 15 spare', () => {
    expect(secretState(opened, 5, T + 19_999)).toBe('opened');
    expect(secretState(opened, 5, T + 20_000)).toBe('expired');
  });

  it('is wiped once the text is removed, opened or not', () => {
    expect(secretState(seen, null, T)).toBe('wiped');
    expect(secretState(removed, 5, T)).toBe('wiped');
  });
});

describe('secretLine', () => {
  it('tells each side what it can', () => {
    expect(secretLine(undefined, null, false, T)).toEqual({ key: 'secret.sealed' });
    expect(secretLine(sealed, null, false, T)).toEqual({ key: 'secret.tapToOpen' });
    expect(secretLine(sealed, null, true, T)).toEqual({ key: 'secret.waiting' });
    expect(secretLine(seen, null, true, T)).toEqual({ key: 'secret.openedAt', at: AT });
    expect(secretLine(removed, null, false, T)).toEqual({ key: 'secret.removedUnopened' });
  });
});

describe('canOpen', () => {
  it('opens only my partner’s sealed envelope', () => {
    expect(canOpen(sealed, null, false, false, T)).toBe(true);
    expect(canOpen(sealed, null, true, false, T)).toBe(false);
    expect(canOpen(undefined, null, false, false, T)).toBe(false);
    expect(canOpen(seen, null, false, false, T)).toBe(false);
  });

  it('retries a lost answer only while the server keeps the text', () => {
    expect(canOpen(opened, null, false, false, T)).toBe(false);
    expect(canOpen(opened, null, false, true, T + 1000)).toBe(true);
    expect(canOpen(opened, null, false, true, T + 121_000)).toBe(false);
  });
});

describe('showForMs', () => {
  it('shows a timer for its seconds and view once until the server drops it', () => {
    expect(showForMs(5, 20_000)).toBe(5000);
    expect(showForMs(5, 2000)).toBe(2000);
    expect(showForMs(null, 120_000)).toBe(120_000);
  });
});
