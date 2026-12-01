import { z } from 'zod';

import { parseDateInput, todayIso } from '@/lib/dates';
import { parseMoneyInput } from '@/lib/format';

/** Ödeme bildirimi formu; tutar kalan borcu aşamaz, tarih gelecekte olamaz. */
export function paymentFormSchema(remaining: number, today: string = todayIso()) {
  return z.object({
    amount: z
      .string()
      .trim()
      .min(1, 'Tutar zorunludur')
      .refine((v) => parseMoneyInput(v) !== null, 'Geçerli bir tutar girin (örn. 1.250,00)')
      .refine((v) => (parseMoneyInput(v) ?? 0) > 0, 'Tutar sıfırdan büyük olmalıdır')
      .refine((v) => (parseMoneyInput(v) ?? 0) <= remaining + 0.001, 'Tutar kalan borcu aşamaz'),
    paymentDate: z
      .string()
      .trim()
      .min(1, 'Ödeme tarihi zorunludur')
      .refine(
        (v) => parseDateInput(v) !== null,
        'Tarihi GG.AA.YYYY biçiminde girin (örn. 05.12.2026)',
      )
      .refine((v) => {
        const iso = parseDateInput(v);
        return iso === null || iso <= today;
      }, 'Ödeme tarihi gelecekte olamaz'),
    description: z.string().trim().max(500, 'Açıklama en fazla 500 karakter olabilir'),
  });
}
export type PaymentFormValues = z.infer<ReturnType<typeof paymentFormSchema>>;
