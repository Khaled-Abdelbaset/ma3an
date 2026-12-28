import { notificationParams, notificationPath } from './routing';

describe('year-end notifications', () => {
  const base = { spaceId: 's', room: '1', yearend: '1' };

  it('opens the hub, and at midnight the midnight scene of the year that ended', () => {
    expect(notificationPath(base)).toBe('/spaces/[id]/room-yearend');
    const midnight = { ...base, midnight: '1', year: '2026' };
    expect(notificationPath(midnight)).toBe('/spaces/[id]/room-year-midnight');
    expect(notificationParams(midnight, 's')).toEqual({ id: 's', year: '2026' });
    expect(notificationParams({ ...midnight, year: 'x' }, 's')).toEqual({ id: 's' });
  });
});
