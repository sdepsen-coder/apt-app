import { z } from 'zod';

import { isValidTrIban, normalizeIban } from '@/lib/iban';
import { parseMoneyInput } from '@/lib/format';

const optionalInt = z
  .string()
  .trim()
  .refine((v) => v === '' || /^-?\d{1,3}$/.test(v), 'Geçerli bir kat numarası girin (örn. 3)');

const optionalPositiveNumber = (msg: string) =>
  z
    .string()
    .trim()
    .refine((v) => {
      if (v === '') return true;
      const n = parseMoneyInput(v);
      return n !== null && n > 0;
    }, msg);

const optionalMoney = z
  .string()
  .trim()
  .refine(
    (v) => v === '' || parseMoneyInput(v) !== null,
    'Geçerli bir tutar girin (örn. 1.250,00)',
  );

export const unitSchema = z.object({
  block: z.string().trim().max(10, 'Blok en fazla 10 karakter olabilir'),
  floor: optionalInt,
  doorNo: z.string().trim().min(1, 'Kapı numarası zorunludur').max(20, 'Kapı numarası çok uzun'),
  unitType: z.string().trim().max(20, 'Daire tipi çok uzun'),
  areaM2: optionalPositiveNumber("Metrekare 0'dan büyük bir sayı olmalıdır"),
  monthlyDuesAmount: optionalMoney,
  isActive: z.boolean(),
});
export type UnitFormValues = z.infer<typeof unitSchema>;

export const emptyUnitForm: UnitFormValues = {
  block: '',
  floor: '',
  doorNo: '',
  unitType: '',
  areaM2: '',
  monthlyDuesAmount: '',
  isActive: true,
};

export interface UnitPayload {
  block: string | null;
  floor: number | null;
  door_no: string;
  unit_type: string | null;
  area_m2: number | null;
  monthly_dues_amount: number | null;
  is_active: boolean;
}

/** Form değerlerini (metin) veritabanı payload'ına çevirir. */
export function toUnitPayload(v: UnitFormValues): UnitPayload {
  const emptyToNull = (s: string) => (s.trim() === '' ? null : s.trim());
  return {
    block: emptyToNull(v.block),
    floor: v.floor.trim() === '' ? null : Number(v.floor),
    door_no: v.doorNo.trim(),
    unit_type: emptyToNull(v.unitType),
    area_m2: v.areaM2.trim() === '' ? null : parseMoneyInput(v.areaM2),
    monthly_dues_amount:
      v.monthlyDuesAmount.trim() === '' ? null : parseMoneyInput(v.monthlyDuesAmount),
    is_active: v.isActive,
  };
}

export const buildingSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Apartman adı en az 2 karakter olmalıdır')
      .max(120, 'Apartman adı çok uzun'),
    address: z.string().trim().max(300, 'Adres çok uzun'),
    iban: z
      .string()
      .trim()
      .refine((v) => v === '' || isValidTrIban(v), 'Geçerli bir TR IBAN girin (örn. TR33 0006 …)'),
    defaultMonthlyDues: z
      .string()
      .trim()
      .min(1, 'Aylık aidat tutarı zorunludur')
      .refine((v) => parseMoneyInput(v) !== null, 'Geçerli bir tutar girin (örn. 1.250,00)'),
    lateFeeEnabled: z.boolean(),
    lateFeeRate: z.string().trim(),
    managerProfileId: z.string(),
  })
  .superRefine((v, ctx) => {
    const rate = v.lateFeeRate === '' ? 0 : parseMoneyInput(v.lateFeeRate);
    if (rate === null || rate < 0 || rate > 100) {
      ctx.addIssue({
        code: 'custom',
        path: ['lateFeeRate'],
        message: 'Oran 0 ile 100 arasında olmalıdır',
      });
    } else if (v.lateFeeEnabled && rate === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['lateFeeRate'],
        message: 'Gecikme faizi açıkken oran 0 olamaz',
      });
    }
  });
export type BuildingFormValues = z.infer<typeof buildingSchema>;

export function toBuildingPayload(v: BuildingFormValues) {
  return {
    name: v.name.trim(),
    address: v.address.trim() === '' ? null : v.address.trim(),
    iban: v.iban.trim() === '' ? null : normalizeIban(v.iban),
    default_monthly_dues: parseMoneyInput(v.defaultMonthlyDues) ?? 0,
    late_fee_enabled: v.lateFeeEnabled,
    late_fee_rate: v.lateFeeRate === '' ? 0 : (parseMoneyInput(v.lateFeeRate) ?? 0),
    manager_user_id: v.managerProfileId === '' ? null : v.managerProfileId,
  };
}
