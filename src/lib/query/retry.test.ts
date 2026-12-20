import { isAuthOrPermissionError, shouldRetryQuery } from './retry';

describe('shouldRetryQuery', () => {
  it('retries a network failure, up to twice', () => {
    const error = new TypeError('Network request failed');
    expect(shouldRetryQuery(0, error)).toBe(true);
    expect(shouldRetryQuery(1, error)).toBe(true);
    expect(shouldRetryQuery(2, error)).toBe(false);
  });

  it('retries when the app already knows the request never reached the server', () => {
    expect(shouldRetryQuery(0, new Error('تعذّر التحميل'), true)).toBe(true);
  });

  it('does not retry a translated error while online (nothing says it is transient)', () => {
    expect(shouldRetryQuery(0, new Error('تعذّر التحميل'), false)).toBe(false);
  });

  it('retries server errors', () => {
    expect(shouldRetryQuery(0, { status: 500 })).toBe(true);
    expect(shouldRetryQuery(0, { status: 503 })).toBe(true);
  });

  it('never retries sign-in or permission refusals', () => {
    expect(shouldRetryQuery(0, { status: 401 }, true)).toBe(false);
    expect(shouldRetryQuery(0, { status: 403 }, true)).toBe(false);
    expect(shouldRetryQuery(0, { code: '42501' }, true)).toBe(false);
    expect(shouldRetryQuery(0, { code: 'PGRST301' }, true)).toBe(false);
  });

  it('never retries other client errors', () => {
    expect(shouldRetryQuery(0, { status: 400 }, true)).toBe(false);
    expect(shouldRetryQuery(0, { status: 404 }, true)).toBe(false);
    expect(shouldRetryQuery(0, { status: 422 }, true)).toBe(false);
    expect(shouldRetryQuery(0, { code: '23505' }, true)).toBe(false);
  });

  it('copes with nothing useful to read', () => {
    expect(shouldRetryQuery(0, null)).toBe(false);
    expect(shouldRetryQuery(0, undefined, true)).toBe(true);
  });
});

describe('isAuthOrPermissionError', () => {
  it('recognises the codes', () => {
    expect(isAuthOrPermissionError({ code: '42501' })).toBe(true);
    expect(isAuthOrPermissionError({ status: '401' })).toBe(true);
    expect(isAuthOrPermissionError({ status: 500 })).toBe(false);
  });
});
