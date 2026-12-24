import { forgetOpening, isUnshown, openIdOf } from './open-requests';

it('asks again with the same id until the words were shown', () => {
  expect(isUnshown('a')).toBe(false);
  const first = openIdOf('a');
  expect(isUnshown('a')).toBe(true);
  expect(openIdOf('a')).toBe(first);
  expect(openIdOf('b')).not.toBe(first);
  forgetOpening('a');
  expect(isUnshown('a')).toBe(false);
  expect(isUnshown('b')).toBe(true);
});
