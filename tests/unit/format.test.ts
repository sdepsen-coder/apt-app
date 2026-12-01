import { describe, expect, it } from 'vitest';
import { formatDate, formatPeriod, formatTRY, parseMoneyInput, toDateOnly } from '@/lib/format';

describe('formatTRY', () => {
  it.each([
    [1250, '1.250,00 ₺'],
    [0, '0,00 ₺'],
    [0.5, '0,50 ₺'],
    [1234567.891, '1.234.567,89 ₺'],
    ['1000.10', '1.000,10 ₺'],
    [-45.5, '-45,50 ₺'],
    [999.995, '1.000,00 ₺'],
    [null, '0,00 ₺'],
    [undefined, '0,00 ₺'],
    [NaN, '0,00 ₺'],
  ])('%s → %s', (input, expected) => {
    expect(formatTRY(input as number)).toBe(expected);
  });
});

describe('parseMoneyInput', () => {
  it.each([
    ['1.250,50', 1250.5],
    ['1250,5', 1250.5],
    ['1250.50', 1250.5],
    ['1.250', 1250],
    ['500', 500],
    ['  ₺ 75,25 ', 75.25],
  ])('%s → %s', (input, expected) => {
    expect(parseMoneyInput(input)).toBe(expected);
  });

  it.each(['', 'abc', '12,345', '1,2,3', '-5', '12.3.4'])('geçersiz: "%s"', (input) => {
    expect(parseMoneyInput(input)).toBeNull();
  });
});

describe('tarih biçimleri', () => {
  it('formatDate GG.AA.YYYY döner ve saat dilimi kaydırmaz', () => {
    expect(formatDate('2026-12-01')).toBe('01.12.2026');
    expect(formatDate('2026-01-31')).toBe('31.01.2026');
    expect(formatDate(new Date(2026, 2, 5))).toBe('05.03.2026');
    expect(formatDate(null)).toBe('');
    expect(formatDate('geçersiz')).toBe('');
  });

  it('formatPeriod Türkçe ay adı verir', () => {
    expect(formatPeriod('2026-12-01')).toBe('Aralık 2026');
    expect(formatPeriod('2026-03-01')).toBe('Mart 2026');
  });

  it('toDateOnly yerel tarihi YYYY-MM-DD yapar', () => {
    expect(toDateOnly(new Date(2026, 0, 9))).toBe('2026-01-09');
  });
});
