import { splitStack } from './avatar-stack';

describe('splitStack', () => {
  it('shows everyone up to the max', () => {
    expect(splitStack(2)).toEqual({ shown: 2, hidden: 0 });
    expect(splitStack(5)).toEqual({ shown: 5, hidden: 0 });
  });
  it('hides the rest behind +n', () => {
    expect(splitStack(7)).toEqual({ shown: 5, hidden: 2 });
    expect(splitStack(4, 3)).toEqual({ shown: 3, hidden: 1 });
  });
  it('handles an empty group', () => {
    expect(splitStack(0)).toEqual({ shown: 0, hidden: 0 });
  });
});
