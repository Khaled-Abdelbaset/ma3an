import {
  currentClock,
  getTimeFormatPreference,
  parseTimeFormat,
  resolveClock,
  setTimeFormatPreference,
  subscribeTimeFormat,
} from './time-format';

describe('parseTimeFormat', () => {
  it('accepts the three choices and falls back to the phone', () => {
    expect(parseTimeFormat('12h')).toBe('12h');
    expect(parseTimeFormat('24h')).toBe('24h');
    expect(parseTimeFormat('system')).toBe('system');
    expect(parseTimeFormat('nonsense')).toBe('system');
    expect(parseTimeFormat(null)).toBe('system');
  });
});

describe('resolveClock', () => {
  it('follows the phone unless the app overrides it', () => {
    expect(resolveClock('system', true)).toBe('24h');
    expect(resolveClock('system', false)).toBe('12h');
    expect(resolveClock('12h', true)).toBe('12h');
    expect(resolveClock('24h', false)).toBe('24h');
  });
});

describe('preference state', () => {
  afterEach(() => setTimeFormatPreference('system'));

  it('notifies listeners only when the value changes', () => {
    const listener = jest.fn();
    const off = subscribeTimeFormat(listener);
    setTimeFormatPreference('24h');
    setTimeFormatPreference('24h');
    expect(listener).toHaveBeenCalledTimes(1);
    expect(getTimeFormatPreference()).toBe('24h');
    expect(currentClock()).toBe('24h');
    off();
    setTimeFormatPreference('12h');
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
