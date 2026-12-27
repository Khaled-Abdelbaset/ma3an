import { buildSitPush, dayText, isFresh, parseSitCall } from './message';

const ID = '0b9b3d0e-5a54-4e5b-9d1c-3f2b8a1c4d5e';

describe('notify-sit-down', () => {
  it('accepts only our two events for a real id', () => {
    expect(parseSitCall({ cycle_id: ID, event: 'moved' })).toEqual({ cycleId: ID, event: 'moved' });
    expect(parseSitCall({ cycle_id: ID, event: 'ended' })).toBeNull();
    expect(parseSitCall({ cycle_id: '1', event: 'moved' })).toBeNull();
    expect(parseSitCall(null)).toBeNull();
  });

  it('pushes only what just happened', () => {
    const now = Date.parse('2027-03-01T10:00:00Z');
    expect(isFresh('2027-03-01T09:59:00Z', now)).toBe(true);
    expect(isFresh('2027-03-01T09:50:00Z', now)).toBe(false);
    expect(isFresh(null, now)).toBe(false);
  });

  it('names the planned day itself, whatever the time zone', () => {
    expect(dayText('2027-03-18', 'en')).toContain('18 March');
    expect(dayText('2027-03-18', 'ar')).toContain('١٨');
  });

  it('calls the sender by the receiver’s nickname, else their name', () => {
    const input = { lang: 'ar', event: 'started', day: '2027-03-18' } as const;
    expect(buildSitPush({ ...input, nickname: 'روحي', profileName: 'x' }).title).toBe('روحي');
    expect(buildSitPush({ ...input, nickname: null, profileName: 'سلمى' }).title).toBe('سلمى');
    expect(buildSitPush({ ...input, nickname: null, profileName: null }).title).toBe('شريكك');
  });
});
