import { CACHE_SCHEMA_VERSION, cacheBuster } from './buster';

describe('cacheBuster', () => {
  it('changes with the account', () => {
    expect(cacheBuster('1.2.0', 'a')).not.toBe(cacheBuster('1.2.0', 'b'));
  });
  it('changes with the app version', () => {
    expect(cacheBuster('1.2.0', 'a')).not.toBe(cacheBuster('1.3.0', 'a'));
  });
  it('has a stable value for nobody signed in', () => {
    expect(cacheBuster('1.2.0', null)).toBe('v1:1.2.0:anon');
  });
  it('changes with the cache schema version, even for the same app version', () => {
    expect(cacheBuster('1.0.0', 'a', 1)).not.toBe(cacheBuster('1.0.0', 'a', 2));
  });
  it('uses the current schema version by default', () => {
    expect(cacheBuster('1.0.0', 'a')).toBe(`v${CACHE_SCHEMA_VERSION}:1.0.0:a`);
  });
});
