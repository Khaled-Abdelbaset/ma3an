import { t } from '@/i18n';

import {
  avatarPath,
  avatarSource,
  greetingName,
  isTextChanged,
  nicknameKey,
  nicknameUpdatedHint,
  profileErrorMessage,
  validateNickname,
  validateProfileName,
} from './logic';

describe('validateProfileName', () => {
  it('requires a name', () => {
    expect(validateProfileName('   ')).toBe('اكتب اسمك');
  });
  it('limits to 60 characters', () => {
    expect(validateProfileName('أ'.repeat(61))).toBeDefined();
    expect(validateProfileName('أ'.repeat(60))).toBeUndefined();
  });
});

describe('validateNickname', () => {
  it('allows empty (clears)', () => {
    expect(validateNickname('  ')).toBeUndefined();
  });
  it('limits to 40 characters', () => {
    expect(validateNickname('أ'.repeat(41))).toBeDefined();
    expect(validateNickname('أ'.repeat(40))).toBeUndefined();
  });
});

describe('greetingName', () => {
  it('prefers the profile row', () => {
    expect(greetingName('خالد', 'meta')).toBe('خالد');
  });
  it('falls back to metadata then undefined', () => {
    expect(greetingName('', 'meta')).toBe('meta');
    expect(greetingName(null, undefined)).toBeUndefined();
  });
});

describe('profileErrorMessage', () => {
  it('maps a row-level-security violation to "not in this space"', () => {
    expect(
      profileErrorMessage({
        message: 'new row violates row-level security policy for table "nicknames"',
      }),
    ).toBe(t('nicknames.err.notInSpace'));
  });
  it('does not blame the user for a plain permission-denied error (QA #29)', () => {
    expect(profileErrorMessage({ message: 'permission denied for table nicknames' })).toBe(
      'حدث خطأ ما، حاول مرة أخرى بعد قليل',
    );
  });
  it('maps check-constraint failures to "too long"', () => {
    expect(
      profileErrorMessage({ message: 'violates check constraint "nicknames_nickname_check"' }),
    ).toBe(t('profile.err.tooLong'));
  });
  it('maps network failures', () => {
    expect(profileErrorMessage({ message: 'Network request failed' })).toBe(
      t('profile.err.network'),
    );
  });
  it('has a generic fallback', () => {
    expect(profileErrorMessage(null)).toBe('حدث خطأ ما، حاول مرة أخرى بعد قليل');
  });
});

describe('isTextChanged', () => {
  it('ignores surrounding spaces', () => {
    expect(isTextChanged('  سارة ', 'سارة')).toBe(false);
  });
  it('treats null and empty as the same', () => {
    expect(isTextChanged('', null)).toBe(false);
    expect(isTextChanged(' ', undefined)).toBe(false);
  });
  it('detects a real change', () => {
    expect(isTextChanged('سارة', null)).toBe(true);
    expect(isTextChanged('', 'سارة')).toBe(true);
  });
});

describe('avatarSource', () => {
  it('has no photo for an empty value', () => {
    expect(avatarSource(null)).toEqual({ kind: 'none' });
    expect(avatarSource('  ')).toEqual({ kind: 'none' });
  });
  it('uses a web link as it is (the Google photo)', () => {
    const url = 'https://lh3.googleusercontent.com/a/abc=s96-c';
    expect(avatarSource(url)).toEqual({ kind: 'url', url });
  });
  it('treats anything else as a path in the private avatars bucket', () => {
    expect(avatarSource('u1/1700000000000.jpg')).toEqual({
      kind: 'path',
      path: 'u1/1700000000000.jpg',
    });
  });
});

describe('avatarPath', () => {
  it('puts the file in the user folder with a fresh name', () => {
    expect(avatarPath('u1', 1700000000000)).toBe('u1/1700000000000.jpg');
  });
});

describe('nicknameKey', () => {
  it('differs per space for the same person', () => {
    expect(nicknameKey('s1', 'u')).not.toBe(nicknameKey('s2', 'u'));
  });
  it('differs per person in the same space', () => {
    expect(nicknameKey('s1', 'a')).not.toBe(nicknameKey('s1', 'b'));
  });
});

describe('nicknameUpdatedHint', () => {
  const now = new Date('2026-12-23T12:00:00Z');
  it('is empty without a time or with a broken one', () => {
    expect(nicknameUpdatedHint(null, now)).toBeNull();
    expect(nicknameUpdatedHint(undefined, now)).toBeNull();
    expect(nicknameUpdatedHint('not a date', now)).toBeNull();
  });
  it('says "just now" for 10 minutes', () => {
    expect(nicknameUpdatedHint('2026-12-23T11:51:00Z', now)).toBe('justNow');
    expect(nicknameUpdatedHint('2026-12-23T11:50:00Z', now)).toBe('today');
  });
  it('counts a time ahead of the phone clock as now', () => {
    expect(nicknameUpdatedHint('2026-12-23T12:05:00Z', now)).toBe('justNow');
  });
  it('says "today" for a day, then nothing', () => {
    expect(nicknameUpdatedHint('2026-12-22T12:00:01Z', now)).toBe('today');
    expect(nicknameUpdatedHint('2026-12-22T12:00:00Z', now)).toBeNull();
  });
});
