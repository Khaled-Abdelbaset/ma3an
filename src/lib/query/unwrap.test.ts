import { errorText, unwrap } from './unwrap';

describe('unwrap', () => {
  it('returns the data of a successful result', () => {
    expect(unwrap({ data: [1, 2], error: null })).toEqual([1, 2]);
  });

  it('throws an Error that carries the translated message', () => {
    expect(() => unwrap({ data: null, error: 'تعذّر التحميل' })).toThrow('تعذّر التحميل');
  });

  it('keeps falsy data (an empty list, zero) as data', () => {
    expect(unwrap({ data: 0, error: null })).toBe(0);
    expect(unwrap({ data: [], error: null })).toEqual([]);
  });
});

describe('errorText', () => {
  it('reads the message, and null when there is no error', () => {
    expect(errorText(new Error('boom'))).toBe('boom');
    expect(errorText(null)).toBeNull();
    expect(errorText(undefined)).toBeNull();
    expect(errorText('plain')).toBe('plain');
  });
});
