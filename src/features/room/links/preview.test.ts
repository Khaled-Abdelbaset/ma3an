import { cleanText, parsePage, readPreview, TITLE_MAX } from './preview';

const BASE = 'https://example.com/post/1';

describe('parsePage', () => {
  it('reads the open graph tags and resolves the picture', () => {
    const html = `<head><title>Plain</title>
      <meta property="og:title" content="A &amp; B &#x645;">
      <meta content='About it' property='og:description'>
      <meta property="og:site_name" content="Example">
      <meta property="og:image" content="/i.png"></head>`;
    expect(parsePage(html, BASE)).toEqual({
      title: 'A & B م',
      description: 'About it',
      site: 'Example',
      imageUrl: 'https://example.com/i.png',
    });
  });

  it('falls back to the title and the description', () => {
    const html = '<title> Hello\n world </title><meta name="description" content="d">';
    expect(parsePage(html, BASE)).toEqual({ title: 'Hello world', description: 'd' });
  });

  it('ignores tags inside scripts and comments', () => {
    const html = `<!-- <meta property="og:title" content="no"> -->
      <script>'<meta property="og:title" content="no">'</script><title>yes</title>`;
    expect(parsePage(html, BASE)?.title).toBe('yes');
  });

  it('gives nothing without a title or when the words cannot be read', () => {
    expect(parsePage('<p>hi</p>', BASE)).toBeNull();
    expect(parsePage('<title>\ufffd\ufffd</title>', BASE)).toBeNull();
  });

  it('stays quick on a hostile page', () => {
    const started = Date.now();
    parsePage('<script'.repeat(50000) + '<meta a="'.repeat(20000), BASE);
    expect(Date.now() - started).toBeLessThan(3000);
  });
});

describe('cleanText', () => {
  it('removes marks that turn the reading order and cuts long text', () => {
    expect(cleanText('a\u202eb\u0000c', 10)).toBe('ab c');
    expect([...cleanText('x'.repeat(500), TITLE_MAX)]).toHaveLength(TITLE_MAX);
  });
});

describe('readPreview', () => {
  const stored = { v: 1, url: 'https://a.com/x', title: 'T', image: 'QUJD', width: 4, height: 2 };
  const text = 'see https://a.com/x';

  it('reads what was stored', () => {
    expect(readPreview(stored, text)).toEqual(stored);
  });

  it('refuses a card whose link the words do not show', () => {
    expect(readPreview({ ...stored, url: 'https://evil.com' }, text)).toBeNull();
    expect(readPreview(stored, 'see https://a.com/xyz')).toBeNull();
    expect(readPreview(stored, null)).toBeNull();
    expect(readPreview('nonsense', text)).toBeNull();
    expect(readPreview({ ...stored, title: ' ' }, text)).toBeNull();
  });

  it('never takes an address for a picture', () => {
    const card = readPreview({ ...stored, image: 'https://evil.com/i.png' }, text);
    expect(card?.title).toBe('T');
    expect(card?.image).toBeUndefined();
  });
});
