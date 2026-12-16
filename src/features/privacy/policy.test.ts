/* eslint-disable @typescript-eslint/no-require-imports -- Node modules, no @types/node in this app */
import { POLICY } from './policy';

// The document without markdown emphasis, so a line of the app text can be found in it.
const nodeFs = require('fs') as { readFileSync(path: string, encoding: string): string };
const doc = nodeFs
  .readFileSync(`${process.cwd()}/docs/PRIVACY_POLICY.md`, 'utf8')
  .replace(/\*\*/g, '');

describe('in-app privacy policy', () => {
  for (const language of ['en', 'ar'] as const) {
    it(`${language}: every line is in docs/PRIVACY_POLICY.md word for word`, () => {
      for (const section of POLICY[language].sections) {
        if (section.heading) expect(doc).toContain(`## ${section.heading}`);
        for (const item of section.items) expect(doc).toContain(item);
      }
      expect(doc).toContain(POLICY[language].title);
    });
  }

  it('says that no location is collected in both languages', () => {
    const text = (language: 'en' | 'ar') =>
      POLICY[language].sections.flatMap((s) => s.items).join(' ');
    expect(text('en')).toContain('We do not collect your location.');
    expect(text('ar')).toContain('لا نجمع موقعك');
  });

  it('has no empty sections', () => {
    for (const language of ['en', 'ar'] as const) {
      for (const section of POLICY[language].sections)
        expect(section.items.length).toBeGreaterThan(0);
    }
  });
});
