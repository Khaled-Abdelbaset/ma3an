import { RELEASES, type ReleaseNote } from '@/i18n/whats-new';

import { currentRelease, decide, isExistingInstall, SEEN_KEY } from './logic';

const note = (text: string): ReleaseNote => ({ icon: 'heart', ar: text, en: text });
const releases = { 11: [note('eleven')], 12: [note('twelve')] };
/** What version 10 leaves behind for someone signed in. */
const upgraded = ['sb-abc-auth-token', 'ma3an.query-cache.v1'];

describe('isExistingInstall', () => {
  it('knows version 10 by its session or its own keys', () => {
    expect(isExistingInstall(['sb-abc-auth-token'])).toBe(true);
    expect(isExistingInstall(['ma3an.language'])).toBe(true);
  });

  it('takes an empty or foreign storage for a fresh install', () => {
    expect(isExistingInstall([])).toBe(false);
    expect(isExistingInstall(['SomeLibrary:flag'])).toBe(false);
  });
});

describe('decide', () => {
  it('says nothing on a fresh install, and remembers the release', () => {
    expect(decide(releases, [], null)).toEqual({ kind: 'remember' });
  });

  it('shows everything after version 10 to someone upgrading from it, newest first', () => {
    expect(decide(releases, upgraded, null)).toEqual({
      kind: 'show',
      notes: [note('twelve'), note('eleven')],
    });
  });

  it('shows only what came after the release they saw', () => {
    expect(decide(releases, [SEEN_KEY], '11')).toEqual({ kind: 'show', notes: [note('twelve')] });
  });

  it('says nothing once this release was seen, or after going back to an older APK', () => {
    expect(decide(releases, upgraded, '12')).toEqual({ kind: 'nothing' });
    expect(decide(releases, upgraded, '13')).toEqual({ kind: 'nothing' });
  });
});

describe('the release notes', () => {
  it('start after version 10 and have both languages in every line', () => {
    for (const [release, notes] of Object.entries(RELEASES)) {
      expect(Number(release)).toBeGreaterThan(10);
      expect(notes.length).toBeGreaterThan(0);
      for (const { ar, en } of notes) {
        expect(ar).toMatch(/[؀-ۿ]/);
        expect(en.trim()).not.toBe('');
        expect(en).not.toMatch(/[؀-ۿ]/);
      }
    }
    expect(currentRelease(RELEASES)).toBeGreaterThanOrEqual(11);
  });
});
