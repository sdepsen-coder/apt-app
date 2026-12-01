import { z } from 'zod';

const email = z
  .string()
  .trim()
  .min(1, 'E-posta adresi zorunludur')
  .pipe(z.email('Geçerli bir e-posta adresi girin'));

const password = z
  .string()
  .min(8, 'Şifre en az 8 karakter olmalıdır')
  .regex(/[A-Za-zÇĞİÖŞÜçğıöşü]/, 'Şifre en az bir harf içermelidir')
  .regex(/[0-9]/, 'Şifre en az bir rakam içermelidir');

/** Türkiye cep telefonu: 05xx xxx xx xx / +90 5xx ... → `+905xxxxxxxxx` */
export function normalizeTrPhone(input: string): string | null {
  const digits = input.replace(/[\s()-]/g, '');
  const m = /^(?:\+?90|0)?(5\d{9})$/.exec(digits);
  return m ? `+90${m[1]}` : null;
}

const optionalPhone = z
  .string()
  .trim()
  .refine(
    (v) => v === '' || normalizeTrPhone(v) !== null,
    'Geçerli bir cep telefonu girin (örn. 0532 123 45 67)',
  );

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Şifre zorunludur'),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(3, 'Ad soyad en az 3 karakter olmalıdır')
      .max(120, 'Ad soyad çok uzun'),
    email,
    phone: optionalPhone,
    password,
    passwordConfirm: z.string().min(1, 'Şifre tekrarı zorunludur'),
  })
  .refine((v) => v.password === v.passwordConfirm, {
    path: ['passwordConfirm'],
    message: 'Şifreler eşleşmiyor',
  });
export type RegisterInput = z.infer<typeof registerSchema>;

export const forgotPasswordSchema = z.object({ email });
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({ password, passwordConfirm: z.string().min(1, 'Şifre tekrarı zorunludur') })
  .refine((v) => v.password === v.passwordConfirm, {
    path: ['passwordConfirm'],
    message: 'Şifreler eşleşmiyor',
  });
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const profileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(3, 'Ad soyad en az 3 karakter olmalıdır')
    .max(120, 'Ad soyad çok uzun'),
  phone: optionalPhone,
});
export type ProfileInput = z.infer<typeof profileSchema>;
