import { PRESETS } from '../../../src/features/status/logic';
import { ar } from '../../../src/i18n/ar';
import { en } from '../../../src/i18n/en';

import { PRESET_TEXT, buildStatusPush, isFresh, parseStatusId } from './message';

const ID = '0f8fad5b-d9cb-469f-a165-70867728950e';

describe('notify-status helpers', () => {
  it('accepts only a well-formed status id', () => {
    expect(parseStatusId({ status_id: ID.toUpperCase() })).toBe(ID);
    expect(parseStatusId({ status_id: 'nope' })).toBeNull();
    expect(parseStatusId(null)).toBeNull();
  });

  it('refuses an old status', () => {
    const now = Date.parse('2026-12-23T12:00:00Z');
    expect(isFresh('2026-12-23T11:59:00Z', now)).toBe(true);
    expect(isFresh('2026-12-23T11:50:00Z', now)).toBe(false);
  });

  it('words the presets exactly as the app does', () => {
    expect(Object.keys(PRESET_TEXT)).toEqual(PRESETS.map((preset) => preset.id));
    for (const { id, emoji } of PRESETS) {
      expect(PRESET_TEXT[id]).toEqual({
        emoji,
        ar: ar[`mood.preset.${id}`],
        en: en[`mood.preset.${id}`],
      });
    }
  });

  const base = { presetId: null, emoji: null, label: null, nickname: null, profileName: 'Ali' };

  it('says the new status under the receiver’s nickname for the sender', () => {
    expect(
      buildStatusPush({ ...base, lang: 'ar', presetId: 'happy', nickname: 'حبيبي' }),
    ).toEqual({ title: 'حبيبي', body: 'حالة جديدة: 😊 مبسوط' });
    expect(buildStatusPush({ ...base, lang: 'en', emoji: '☕', label: 'coffee' })).toEqual({
      title: 'Ali',
      body: 'New status: ☕ coffee',
    });
  });

  it('still says something for a preset it does not know', () => {
    expect(buildStatusPush({ ...base, lang: 'en', presetId: 'new_one' }).body).toBe('New status');
  });
});
