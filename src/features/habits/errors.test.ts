import { habitErrorMessage } from './errors';

describe('habitErrorMessage', () => {
  it('explains a denied write', () => {
    expect(habitErrorMessage({ code: '42501' })).toContain('مينفعش');
    expect(habitErrorMessage({ message: 'new row violates row-level security policy' })).toContain(
      'مينفعش',
    );
  });

  it('explains constraint failures', () => {
    expect(habitErrorMessage({ code: '23514' })).toContain('الهدف');
    expect(habitErrorMessage({ code: '23503' })).toContain('القسم');
  });

  it('explains a habit deleted by someone else', () => {
    expect(habitErrorMessage({ code: 'not_found' })).toContain('مبقتش موجودة');
    expect(habitErrorMessage({ code: 'PGRST116' })).toContain('مبقتش موجودة');
  });

  it('explains network failures and falls back to a generic message', () => {
    expect(habitErrorMessage({ message: 'Network request failed' })).toContain('مفيش نت');
    expect(habitErrorMessage({ message: 'boom' })).toContain('حصلت حاجة غريبة');
  });
});
