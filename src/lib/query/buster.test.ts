import { cacheBuster } from './buster';

describe('cacheBuster', () => {
  it('changes with the account', () => {
    expect(cacheBuster('1.2.0', 'a')).not.toBe(cacheBuster('1.2.0', 'b'));
  });
  it('changes with the app version', () => {
    expect(cacheBuster('1.2.0', 'a')).not.toBe(cacheBuster('1.3.0', 'a'));
  });
  it('has a stable value for nobody signed in', () => {
    expect(cacheBuster('1.2.0', null)).toBe('1.2.0:anon');
  });
});
