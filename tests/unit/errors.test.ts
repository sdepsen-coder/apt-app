import { describe, expect, it } from 'vitest';
import { AppError, toUserMessage } from '@/lib/errors';

describe('toUserMessage', () => {
  it('AppError mesajını olduğu gibi döner', () => {
    expect(toUserMessage(new AppError('Özel mesaj'))).toBe('Özel mesaj');
  });

  it('Supabase auth hata kodlarını Türkçeye çevirir', () => {
    expect(
      toUserMessage({ code: 'invalid_credentials', message: 'Invalid login credentials' }),
    ).toBe('E-posta veya şifre hatalı.');
    expect(toUserMessage({ code: 'user_already_exists' })).toMatch(/zaten bir hesap/);
    expect(toUserMessage({ code: 'weak_password' })).toMatch(/Şifre çok zayıf/);
    expect(toUserMessage({ code: 'over_email_send_rate_limit' })).toMatch(/Çok sık/);
  });

  it('ağ hatalarını tanır', () => {
    expect(toUserMessage(new TypeError('Network request failed'))).toMatch(/İnternet bağlantısı/);
    expect(toUserMessage({ message: 'fetch failed' })).toMatch(/İnternet bağlantısı/);
  });

  it('RLS / yetki hatalarını tanır', () => {
    expect(toUserMessage({ code: '42501', message: 'x' })).toBe('Bu işlem için yetkiniz yok.');
    expect(
      toUserMessage({ message: 'new row violates row-level security policy for table "payments"' }),
    ).toBe('Bu işlem için yetkiniz yok.');
  });

  it('veritabanı iş kuralı (P0001) mesajını olduğu gibi geçirir', () => {
    expect(toUserMessage({ code: 'P0001', message: 'Ödeme tutarı kalan borcu aşamaz' })).toBe(
      'Ödeme tutarı kalan borcu aşamaz',
    );
  });

  it('bilinmeyen hatada teknik detay sızdırmadan genel mesaj verir', () => {
    expect(toUserMessage({ message: 'relation "x" does not exist', code: '42P01' })).toMatch(
      /Beklenmeyen bir hata/,
    );
    expect(toUserMessage(undefined)).toMatch(/Beklenmeyen bir hata/);
    expect(toUserMessage({ status: 503 })).toMatch(/Sunucuya/);
  });
});
