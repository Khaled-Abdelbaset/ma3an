import { isTransient } from './api';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

describe('isTransient', () => {
  it('retries what the network or a limit caused, and gives up on a refusal', () => {
    expect(isTransient({ message: 'TypeError: Network request failed' }, true)).toBe(true);
    expect(isTransient({ message: 'rate_limited' }, true)).toBe(true);
    expect(isTransient({ message: 'JWT expired' }, true)).toBe(true);
    expect(isTransient({ message: 'anything' }, false)).toBe(true);
    expect(isTransient({ message: 'not_member' }, true)).toBe(false);
    expect(isTransient({ message: 'no_partner' }, true)).toBe(false);
  });
});
