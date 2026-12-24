import { pinStep } from './pin-step';

describe('pinStep', () => {
  const ids = ['newest', 'older', 'oldest'];

  it('walks from the latest pin to the oldest and round again', () => {
    expect(pinStep(ids, null)).toEqual({ at: 0, after: 'older' });
    expect(pinStep(ids, 'older')).toEqual({ at: 1, after: 'oldest' });
    expect(pinStep(ids, 'oldest')).toEqual({ at: 2, after: 'newest' });
  });

  it('starts over when the one it was on is unpinned', () => {
    expect(pinStep(ids, 'gone')).toEqual({ at: 0, after: 'older' });
  });
});
