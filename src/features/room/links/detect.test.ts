import { findLinks, hostOf, hrefOf, isPublicHref, splitLinks } from './detect';

describe('splitLinks', () => {
  it('cuts the words into text and links, in order', () => {
    expect(splitLinks('see https://a.com/x now')).toEqual([
      { text: 'see ', link: false },
      { text: 'https://a.com/x', link: true },
      { text: ' now', link: false },
    ]);
  });

  it('leaves the punctuation of the sentence outside, Arabic included', () => {
    expect(findLinks('شوف https://a.com/x، وكمان www.b.org؟')).toEqual([
      'https://a.com/x',
      'www.b.org',
    ]);
    expect(findLinks('(https://a.com).')).toEqual(['https://a.com']);
  });

  it('keeps brackets the link opened', () => {
    expect(findLinks('https://en.wikipedia.org/wiki/A_(b)')).toEqual([
      'https://en.wikipedia.org/wiki/A_(b)',
    ]);
  });

  it('takes web addresses only', () => {
    expect(findLinks('javascript:alert(1) file:///etc ftp://a.com name.com awww.no')).toEqual([]);
    expect(findLinks('https://google.com@evil.com/')).toEqual([]);
    expect(findLinks('https://')).toEqual([]);
  });

  it('returns plain words whole', () => {
    expect(splitLinks('مرحبا')).toEqual([{ text: 'مرحبا', link: false }]);
  });
});

describe('addresses', () => {
  it('adds https to a www link', () => {
    expect(hrefOf('www.a.com')).toBe('https://www.a.com');
    expect(hostOf('https://WWW.Example.com:8080/a')).toBe('example.com');
  });

  it('keeps the phone and the home network out of previews', () => {
    for (const href of [
      'http://localhost/',
      'http://router.local/',
      'http://192.168.1.1/',
      'http://10.0.0.2:8080/',
      'http://127.0.0.1/',
      'http://172.20.0.1/',
      'http://0x7f.0.0.1/',
      'http://2130706433/',
      'http://[::1]/',
    ]) {
      expect([href, isPublicHref(href)]).toEqual([href, false]);
    }
    expect(isPublicHref('https://example.com/a')).toBe(true);
    expect(isPublicHref('http://8.8.8.8/')).toBe(true);
  });
});
