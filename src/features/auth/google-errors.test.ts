import { googleErrorMessage } from './errors';

describe('googleErrorMessage', () => {
  it('explains a cancelled sign-in', () => {
    expect(googleErrorMessage({ code: 'SIGN_IN_CANCELLED' })).toContain('اتلغى');
    expect(googleErrorMessage({ code: 12501 })).toContain('اتلغى');
  });

  it('explains missing Play Services and a sign-in already in progress', () => {
    expect(googleErrorMessage({ code: 'PLAY_SERVICES_NOT_AVAILABLE' })).toContain('Google Play');
    expect(googleErrorMessage({ code: 'IN_PROGRESS' })).toContain('بندخّلك');
  });

  it('has a message for a missing client id or ID token', () => {
    expect(googleErrorMessage({ code: 'MISSING_CLIENT_ID' })).toContain('Google');
    expect(googleErrorMessage({ code: 'NO_ID_TOKEN' })).toContain('Google');
  });

  it('falls back to the Supabase auth messages', () => {
    expect(googleErrorMessage({ message: 'Failed to fetch' })).toContain('مفيش نت');
    expect(googleErrorMessage({ message: 'boom' })).toContain('حصلت حاجة غريبة');
  });
});
