import { describe, expect, it } from 'vitest';
import {
  forgotPasswordSchema,
  loginSchema,
  normalizeTrPhone,
  profileSchema,
  registerSchema,
  resetPasswordSchema,
} from '@/features/auth/schemas';

const messages = (r: { success: boolean; error?: { issues: { message: string }[] } }) =>
  r.error?.issues.map((i) => i.message) ?? [];

describe('normalizeTrPhone', () => {
  it.each([
    ['0532 123 45 67', '+905321234567'],
    ['+90 (532) 123-45-67', '+905321234567'],
    ['5321234567', '+905321234567'],
    ['905321234567', '+905321234567'],
  ])('%s → %s', (i, o) => expect(normalizeTrPhone(i)).toBe(o));
  it.each(['123', '0212 123 45 67', 'abc', '+1 555 123 4567'])('geçersiz: %s', (i) =>
    expect(normalizeTrPhone(i)).toBeNull(),
  );
});

describe('loginSchema', () => {
  it('geçerli girişi kabul eder ve e-postayı kırpar', () => {
    const r = loginSchema.safeParse({ email: '  ali@ornek.com ', password: 'x' });
    expect(r.success).toBe(true);
    expect(r.success && r.data.email).toBe('ali@ornek.com');
  });
  it('Türkçe hata mesajları verir', () => {
    expect(messages(loginSchema.safeParse({ email: '', password: '' }))).toEqual(
      expect.arrayContaining(['E-posta adresi zorunludur', 'Şifre zorunludur']),
    );
    expect(messages(loginSchema.safeParse({ email: 'abc', password: 'x' }))).toContain(
      'Geçerli bir e-posta adresi girin',
    );
  });
});

describe('registerSchema', () => {
  const valid = {
    fullName: 'Ayşe Yılmaz',
    email: 'ayse@ornek.com',
    phone: '0532 123 45 67',
    password: 'Sifre1234',
    passwordConfirm: 'Sifre1234',
  };
  it('geçerli kaydı kabul eder; telefon opsiyoneldir', () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
    expect(registerSchema.safeParse({ ...valid, phone: '' }).success).toBe(true);
  });
  it('zayıf şifreyi reddeder', () => {
    expect(
      messages(registerSchema.safeParse({ ...valid, password: 'kisa', passwordConfirm: 'kisa' })),
    ).toContain('Şifre en az 8 karakter olmalıdır');
    expect(
      messages(
        registerSchema.safeParse({
          ...valid,
          password: 'sadeceharfler',
          passwordConfirm: 'sadeceharfler',
        }),
      ),
    ).toContain('Şifre en az bir rakam içermelidir');
    expect(
      messages(
        registerSchema.safeParse({ ...valid, password: '12345678', passwordConfirm: '12345678' }),
      ),
    ).toContain('Şifre en az bir harf içermelidir');
  });
  it('şifre eşleşmesini kontrol eder', () => {
    expect(
      messages(registerSchema.safeParse({ ...valid, passwordConfirm: 'Baska1234' })),
    ).toContain('Şifreler eşleşmiyor');
  });
  it('geçersiz telefon ve kısa ad soyadı reddeder', () => {
    expect(messages(registerSchema.safeParse({ ...valid, phone: '123' }))).toContain(
      'Geçerli bir cep telefonu girin (örn. 0532 123 45 67)',
    );
    expect(messages(registerSchema.safeParse({ ...valid, fullName: 'Al' }))).toContain(
      'Ad soyad en az 3 karakter olmalıdır',
    );
  });
});

describe('diğer şemalar', () => {
  it('forgotPasswordSchema e-posta ister', () => {
    expect(forgotPasswordSchema.safeParse({ email: 'a@b.co' }).success).toBe(true);
    expect(forgotPasswordSchema.safeParse({ email: 'x' }).success).toBe(false);
  });
  it('resetPasswordSchema eşleşme ve güç ister', () => {
    expect(
      resetPasswordSchema.safeParse({ password: 'Yeni12345', passwordConfirm: 'Yeni12345' })
        .success,
    ).toBe(true);
    expect(
      resetPasswordSchema.safeParse({ password: 'Yeni12345', passwordConfirm: 'x' }).success,
    ).toBe(false);
  });
  it('profileSchema ad ve opsiyonel telefon doğrular', () => {
    expect(profileSchema.safeParse({ fullName: 'Mehmet Kaya', phone: '' }).success).toBe(true);
    expect(profileSchema.safeParse({ fullName: 'M', phone: '' }).success).toBe(false);
  });
});
