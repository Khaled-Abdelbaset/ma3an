import { habitErrorMessage } from './errors';

describe('habitErrorMessage', () => {
  it('explains a denied write', () => {
    expect(habitErrorMessage({ code: '42501' })).toContain('لا يمكنك');
    expect(habitErrorMessage({ message: 'new row violates row-level security policy' })).toContain(
      'لا يمكنك',
    );
  });

  it('explains constraint failures', () => {
    expect(habitErrorMessage({ code: '23514' })).toContain('الهدف');
    expect(habitErrorMessage({ code: '23503' })).toContain('القسم');
  });

  it('explains a habit deleted by someone else', () => {
    expect(habitErrorMessage({ code: 'not_found' })).toContain('لم تعد موجودة');
    expect(habitErrorMessage({ code: 'PGRST116' })).toContain('لم تعد موجودة');
  });

  it('explains network failures and falls back to a generic message', () => {
    expect(habitErrorMessage({ message: 'Network request failed' })).toContain('الإنترنت');
    expect(habitErrorMessage({ message: 'boom' })).toContain('غير متوقع');
  });
});
