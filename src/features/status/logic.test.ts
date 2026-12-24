import { MoodColors } from '@/constants/mood-colors';
import { translate, type MessageKey } from '@/i18n/core';

import { describeStatus, describeStatusMessage } from './describe';
import {
  PRESETS,
  checkedIn,
  currentOf,
  expiryMinutes,
  moodOf,
  nextExpiry,
  showing,
  splitCustomMessage,
  statusFace,
  validateCustom,
} from './logic';
import type { Status } from './types';

const ME = 'me';
const PARTNER = 'partner';
const NOW = Date.parse('2026-12-23T12:00:00Z');
const at = (hour: number) => `2026-12-23T${String(hour).padStart(2, '0')}:00:00Z`;

function status(userId: string, hour: number, over: Partial<Status> = {}): Status {
  return {
    id: `${userId}-${hour}`,
    space_id: 's1',
    user_id: userId,
    client_id: null,
    day: '2026-12-23',
    preset_id: 'happy',
    emoji: null,
    label: null,
    expires_at: null,
    created_at: at(hour),
    ...over,
  };
}

const en = (key: MessageKey) => translate('en', key);

describe('the mood of the Room', () => {
  it('is the latest status, then the other one, then none', () => {
    const rows = [
      status(ME, 9, { preset_id: 'sad' }),
      status(PARTNER, 10, { preset_id: 'love', expires_at: at(14) }),
    ];
    expect(moodOf(rows, NOW)).toBe('love');
    expect(moodOf(rows, Date.parse(at(15)))).toBe('sad');
    expect(moodOf([], NOW)).toBeNull();
  });

  it('is custom for their own words and for a preset not known here', () => {
    expect(moodOf([status(ME, 9, { preset_id: null, emoji: '☕', label: 'x' })], NOW)).toBe(
      'custom',
    );
    expect(moodOf([status(ME, 9, { preset_id: 'later_preset' })], NOW)).toBe('custom');
  });

  it('has a palette for every preset', () => {
    expect(Object.keys(MoodColors).sort()).toEqual([...PRESETS.map((p) => p.id), 'custom'].sort());
  });
});

describe('which status shows', () => {
  it('puts the latest unexpired status first, then the other partner', () => {
    const rows = [status(ME, 9), status(PARTNER, 10)];
    expect(showing(rows, NOW).map((s) => s.user_id)).toEqual([PARTNER, ME]);
  });

  it('falls back to the other partner when the latest expired, then to the default', () => {
    const rows = [status(ME, 9), status(PARTNER, 10, { expires_at: at(11) })];
    expect(showing(rows, NOW).map((s) => s.user_id)).toEqual([ME]);
    expect(showing([status(ME, 9, { expires_at: at(11) })], NOW)).toEqual([]);
    expect(showing([], NOW)).toEqual([]);
  });

  it('never brings an older status back when the newest one expired', () => {
    const rows = [status(ME, 8), status(ME, 9, { expires_at: at(10) })];
    expect(currentOf(rows, ME, NOW)).toBeNull();
  });

  it('knows when to redraw', () => {
    const rows = [
      status(ME, 9, { expires_at: at(14) }),
      status(PARTNER, 9, { expires_at: at(13) }),
    ];
    expect(nextExpiry(rows, NOW)).toBe(Date.parse(at(13)));
    expect(nextExpiry([status(ME, 9, { expires_at: at(11) })], NOW)).toBeNull();
  });
});

describe('daily mood check-in', () => {
  it('is any status set today, even one that expired', () => {
    const rows = [status(ME, 9, { expires_at: at(10) })];
    expect(checkedIn(rows, ME, '2026-12-23')).toBe(true);
    expect(checkedIn(rows, ME, '2026-12-24')).toBe(false);
    expect(checkedIn(rows, PARTNER, '2026-12-23')).toBe(false);
  });
});

describe('expiry choices', () => {
  it('sends a duration, up to local midnight for "today"', () => {
    const now = new Date(2026, 11, 23, 22, 30);
    expect(expiryMinutes('none', now)).toBeNull();
    expect(expiryMinutes('hour', now)).toBe(60);
    expect(expiryMinutes('fourHours', now)).toBe(240);
    expect(expiryMinutes('today', now)).toBe(90);
    expect(expiryMinutes('today', new Date(2026, 11, 23, 23, 59, 59))).toBe(1);
  });
});

describe('custom status', () => {
  it('needs one emoji and a few words', () => {
    expect(validateCustom('🌷', 'at home')).toBeNull();
    expect(validateCustom('👨‍👩‍👧', 'family')).toBeNull();
    expect(validateCustom('', 'x')).toBe('emoji');
    expect(validateCustom('ab', 'x')).toBe('emoji');
    expect(validateCustom('بيت', 'x')).toBe('emoji');
    expect(validateCustom('🌷', '  ')).toBe('label');
    expect(validateCustom('🌷', 'x'.repeat(61))).toBe('labelTooLong');
  });

  it('splits the text of a custom status message', () => {
    expect(splitCustomMessage('☕ coffee time')).toEqual({ emoji: '☕', label: 'coffee time' });
    expect(splitCustomMessage('☕')).toEqual({ emoji: '☕', label: '' });
  });
});

describe('describing a status', () => {
  it('has nine presets, each named in both languages', () => {
    expect(PRESETS).toHaveLength(9);
    for (const { id } of PRESETS) {
      for (const language of ['en', 'ar'] as const) {
        expect(translate(language, `mood.preset.${id}`)).toBeTruthy();
      }
    }
  });

  it('uses the preset words, the custom words, or a note for an unknown preset', () => {
    expect(describeStatus(status(ME, 9), en)).toEqual({ emoji: '😊', label: 'Happy' });
    expect(
      describeStatus(status(ME, 9, { preset_id: null, emoji: '🌷', label: 'home' }), en),
    ).toEqual({ emoji: '🌷', label: 'home' });
    expect(describeStatus(status(ME, 9, { preset_id: 'new_one' }), en).label).toBe(
      en('room.unsupported'),
    );
    expect(describeStatusMessage({ presetId: null, body: '☕ coffee' }, en)).toEqual({
      emoji: '☕',
      label: 'coffee',
    });
    expect(describeStatusMessage({ presetId: 'love', body: null }, en).emoji).toBe('❤️');
  });
});

describe('status circle', () => {
  it('puts the emoji inside and the name under it', () => {
    expect(statusFace({ emoji: '😊', label: 'Happy' })).toEqual({
      kind: 'emoji',
      circle: '😊',
      below: 'Happy',
    });
  });

  it('puts the name inside when there is no emoji', () => {
    expect(statusFace({ emoji: ' ', label: 'Busy' })).toEqual({
      kind: 'words',
      circle: 'Busy',
      below: '',
    });
  });

  it('is empty without a status', () => {
    expect(statusFace(null)).toEqual({ kind: 'empty' });
    expect(statusFace({ emoji: '', label: '' })).toEqual({ kind: 'empty' });
  });
});
