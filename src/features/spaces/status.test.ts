import {
  DEFAULT_TONE,
  STATUS_ICON_KEYS,
  STATUS_MAX_LENGTH,
  sameStatus,
  shownStreakLine,
  statusFromRow,
  validateStatusText,
} from './status';

const row = (text: string | null, icon: string | null, tone: string | null) => ({
  status_text: text,
  status_icon: icon,
  status_tone: tone,
});

test('a row with text and a known icon is a status; the tone falls back to the default', () => {
  expect(statusFromRow(row(' Date night ', 'heart', 'couple'))).toEqual({
    text: 'Date night',
    icon: 'heart',
    tone: 'couple',
  });
  expect(statusFromRow(row('Rest', 'moon', null))?.tone).toBe(DEFAULT_TONE);
  expect(statusFromRow(row('Rest', 'moon', 'purple'))?.tone).toBe(DEFAULT_TONE);
});

test('missing, blank or unknown pieces mean no custom status', () => {
  expect(statusFromRow(row(null, null, null))).toBeNull();
  expect(statusFromRow(row('  ', 'heart', null))).toBeNull();
  expect(statusFromRow(row('Hi', null, null))).toBeNull();
  expect(statusFromRow(row('Hi', 'skull', null))).toBeNull();
});

test('text must be 1 to 40 characters after trimming', () => {
  expect(validateStatusText('')).toBe('empty');
  expect(validateStatusText('   ')).toBe('empty');
  expect(validateStatusText('x'.repeat(STATUS_MAX_LENGTH))).toBeUndefined();
  expect(validateStatusText(` ${'x'.repeat(STATUS_MAX_LENGTH)} `)).toBeUndefined();
  expect(validateStatusText('x'.repeat(STATUS_MAX_LENGTH + 1))).toBe('tooLong');
});

test('the custom status replaces the automatic line, and null brings it back', () => {
  const status = { text: 'Hi', icon: 'star', tone: 'accent' } as const;
  expect(shownStreakLine(status)).toEqual({ kind: 'custom', status });
  expect(shownStreakLine(null)).toEqual({ kind: 'auto' });
});

test('there are twelve icons', () => {
  expect(STATUS_ICON_KEYS).toHaveLength(12);
});

test('sameStatus compares every part', () => {
  const a = { text: 'Hi', icon: 'star', tone: 'accent' } as const;
  expect(sameStatus(a, { ...a })).toBe(true);
  expect(sameStatus(a, { ...a, tone: 'couple' })).toBe(false);
  expect(sameStatus(null, null)).toBe(true);
  expect(sameStatus(a, null)).toBe(false);
});
