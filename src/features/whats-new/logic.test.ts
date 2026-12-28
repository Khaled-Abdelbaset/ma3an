import { GROUPS, RELEASES, type Release, type ReleaseNote } from '@/i18n/whats-new';

import { currentRelease, decide, history, isExistingInstall, SEEN_KEY } from './logic';

const note = (text: string): ReleaseNote => ({ icon: 'heart', ar: text, en: text });
const release = (parts: Partial<Release>): Release => ({
  features: [],
  improvements: [],
  fixes: [],
  ...parts,
});
const releases = {
  11: release({ features: [note('eleven new')], fixes: [note('eleven fix')] }),
  12: release({ fixes: [note('twelve fix')] }),
};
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

  it('shows everything after version 10 by group, newest first, without empty groups', () => {
    expect(decide(releases, upgraded, null)).toEqual({
      kind: 'show',
      sections: [
        { group: 'features', notes: [note('eleven new')] },
        { group: 'fixes', notes: [note('twelve fix'), note('eleven fix')] },
      ],
    });
  });

  it('shows only what came after the release they saw', () => {
    expect(decide(releases, [SEEN_KEY], '11')).toEqual({
      kind: 'show',
      sections: [{ group: 'fixes', notes: [note('twelve fix')] }],
    });
  });

  it('says nothing once this release was seen, or after going back to an older APK', () => {
    expect(decide(releases, upgraded, '12')).toEqual({ kind: 'nothing' });
    expect(decide(releases, upgraded, '13')).toEqual({ kind: 'nothing' });
  });
});

describe('history', () => {
  it('lists every release newest first, with its date and only its filled groups', () => {
    const dated = { ...releases, 2: release({ date: '2026-12-24' }) };
    expect(history(dated)).toEqual([
      { version: 12, sections: [{ group: 'fixes', notes: [note('twelve fix')] }] },
      {
        version: 11,
        sections: [
          { group: 'features', notes: [note('eleven new')] },
          { group: 'fixes', notes: [note('eleven fix')] },
        ],
      },
      { version: 2, date: '2026-12-24', sections: [] },
    ]);
  });
});

describe('the release notes', () => {
  it('have both languages in every line', () => {
    for (const groups of Object.values(RELEASES)) {
      for (const { ar, en } of GROUPS.flatMap((group) => groups[group])) {
        expect(ar).toMatch(/[\u0600-\u06FF]/);
        expect(en.trim()).not.toBe('');
        expect(en).not.toMatch(/[\u0600-\u06FF]/);
      }
    }
  });

  it('say something for every release that has a pop-up', () => {
    for (const [number, groups] of Object.entries(RELEASES)) {
      if (Number(number) <= 10) continue;
      expect(GROUPS.flatMap((group) => groups[group]).length).toBeGreaterThan(0);
    }
    expect(currentRelease(RELEASES)).toBeGreaterThanOrEqual(11);
  });

  it('have real dates that never go back as the number grows', () => {
    const dates = history(RELEASES).flatMap((entry) => (entry.date ? [entry.date] : []));
    for (const date of dates) {
      expect(new Date(date).toISOString().slice(0, 10)).toBe(date);
    }
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it('keep the releases before the pop-up out of it', () => {
    expect(decide(RELEASES, [SEEN_KEY], '1')).toEqual(decide(RELEASES, [SEEN_KEY], '10'));
  });
});
