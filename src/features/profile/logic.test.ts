import {
  avatarPath,
  avatarSource,
  buildContacts,
  greetingName,
  isTextChanged,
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

describe('buildContacts', () => {
  it('excludes me, dedupes, and joins names and nicknames', () => {
    const contacts = buildContacts(
      'me',
      ['me', 'a', 'a', 'b'],
      { a: 'علي', b: 'بسمة' },
      { a: 'حبيبي' },
    );
    expect(contacts).toEqual(
      [
        { userId: 'b', name: 'بسمة', nickname: null },
        { userId: 'a', name: 'علي', nickname: 'حبيبي' },
      ].sort((x, y) => (x.nickname ?? x.name).localeCompare(y.nickname ?? y.name, 'ar')),
    );
    expect(contacts.find((c) => c.userId === 'me')).toBeUndefined();
  });
  it('uses a placeholder for unknown names', () => {
    expect(buildContacts('me', ['x'], {}, {})[0].name).toBe('شخص');
  });
});

describe('profileErrorMessage', () => {
  it('maps RLS failures', () => {
    expect(profileErrorMessage({ message: 'new row violates row-level security policy' })).toMatch(
      /مساحة/,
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
