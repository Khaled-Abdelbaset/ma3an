import {
  asksBeforeChange,
  CONSENT_FLAGS,
  consentsFromRow,
  DEFAULT_CONSENTS,
  isConsentFlag,
} from './consents';

describe('consents', () => {
  it('start with every flag off', () => {
    expect(Object.values(DEFAULT_CONSENTS).every((value) => value === false)).toBe(true);
    expect(Object.keys(DEFAULT_CONSENTS).sort()).toEqual([...CONSENT_FLAGS].sort());
  });

  it('read a stored row, and treat no row or a missing value as off', () => {
    expect(consentsFromRow(null)).toEqual(DEFAULT_CONSENTS);
    expect(consentsFromRow({ mood_sharing: true, photo_sharing: false })).toEqual({
      ...DEFAULT_CONSENTS,
      mood_sharing: true,
    });
  });

  it('do not share the defaults object', () => {
    const a = consentsFromRow(null);
    a.mood_sharing = true;
    expect(DEFAULT_CONSENTS.mood_sharing).toBe(false);
  });

  it('ask first only before read receipts are switched off', () => {
    expect(asksBeforeChange('read_receipts', false)).toBe(true);
    expect(asksBeforeChange('read_receipts', true)).toBe(false);
    expect(asksBeforeChange('presence_visible', false)).toBe(false);
  });

  it('recognise flags', () => {
    expect(isConsentFlag('push_previews')).toBe(true);
    expect(isConsentFlag('location')).toBe(false);
  });
});
