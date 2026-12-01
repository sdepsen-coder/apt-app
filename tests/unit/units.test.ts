import { describe, expect, it } from 'vitest';
import { formatIban, isValidTrIban, normalizeIban } from '@/lib/iban';
import {
  buildingSchema,
  emptyUnitForm,
  toBuildingPayload,
  toUnitPayload,
  unitSchema,
} from '@/features/units/schemas';
import { compareUnits, mapUnit, unitLabel, type UnitRow } from '@/types/units';

const msgs = (r: { error?: { issues: { message: string }[] } }) =>
  r.error?.issues.map((i) => i.message) ?? [];

describe('IBAN', () => {
  it('geçerli TR IBAN (boşluklu/küçük harfli) kabul edilir', () => {
    expect(isValidTrIban('TR33 0006 1005 1978 6457 8413 26')).toBe(true);
    expect(isValidTrIban('tr330006100519786457841326')).toBe(true);
  });
  it('sağlama toplamı, ülke ve uzunluk hatalarını reddeder', () => {
    expect(isValidTrIban('TR330006100519786457841327')).toBe(false);
    expect(isValidTrIban('DE89370400440532013000')).toBe(false);
    expect(isValidTrIban('TR12')).toBe(false);
    expect(isValidTrIban('')).toBe(false);
  });
  it('normalize ve format', () => {
    expect(normalizeIban(' tr33 0006 ')).toBe('TR330006');
    expect(formatIban('TR330006100519786457841326')).toBe('TR33 0006 1005 1978 6457 8413 26');
  });
});

describe('unitSchema / toUnitPayload', () => {
  const valid = { ...emptyUnitForm, doorNo: '12' };
  it('yalnızca kapı numarası zorunlu', () => {
    expect(unitSchema.safeParse(valid).success).toBe(true);
    expect(msgs(unitSchema.safeParse(emptyUnitForm))).toContain('Kapı numarası zorunludur');
  });
  it('geçersiz kat / metrekare / aidat mesajları', () => {
    const r = unitSchema.safeParse({
      ...valid,
      floor: 'abc',
      areaM2: '-3',
      monthlyDuesAmount: 'x',
    });
    expect(msgs(r)).toEqual(
      expect.arrayContaining([
        'Geçerli bir kat numarası girin (örn. 3)',
        "Metrekare 0'dan büyük bir sayı olmalıdır",
        'Geçerli bir tutar girin (örn. 1.250,00)',
      ]),
    );
  });
  it('payload: boşlar null, Türkçe tutar sayıya döner, negatif kat (bodrum) kabul edilir', () => {
    expect(
      toUnitPayload({
        block: ' A ',
        floor: '-1',
        doorNo: ' 3 ',
        unitType: '2+1',
        areaM2: '95,5',
        monthlyDuesAmount: '1.250,50',
        isActive: true,
      }),
    ).toEqual({
      block: 'A',
      floor: -1,
      door_no: '3',
      unit_type: '2+1',
      area_m2: 95.5,
      monthly_dues_amount: 1250.5,
      is_active: true,
    });
    expect(toUnitPayload(valid)).toMatchObject({
      block: null,
      floor: null,
      unit_type: null,
      area_m2: null,
      monthly_dues_amount: null,
    });
  });
});

describe('buildingSchema / toBuildingPayload', () => {
  const valid = {
    name: 'Güneş Apartmanı',
    address: '',
    iban: 'TR33 0006 1005 1978 6457 8413 26',
    defaultMonthlyDues: '1.250,00',
    lateFeeEnabled: false,
    lateFeeRate: '',
    managerProfileId: '',
  };
  it('geçerli formu kabul eder', () => expect(buildingSchema.safeParse(valid).success).toBe(true));
  it('IBAN boş olabilir ama yanlışsa reddedilir', () => {
    expect(buildingSchema.safeParse({ ...valid, iban: '' }).success).toBe(true);
    expect(msgs(buildingSchema.safeParse({ ...valid, iban: 'TR33 0006' }))).toContain(
      'Geçerli bir TR IBAN girin (örn. TR33 0006 …)',
    );
  });
  it('faiz açıkken oran > 0 ve ≤ 100 olmalı', () => {
    expect(
      msgs(buildingSchema.safeParse({ ...valid, lateFeeEnabled: true, lateFeeRate: '0' })),
    ).toContain('Gecikme faizi açıkken oran 0 olamaz');
    expect(msgs(buildingSchema.safeParse({ ...valid, lateFeeRate: '120' }))).toContain(
      'Oran 0 ile 100 arasında olmalıdır',
    );
    expect(
      buildingSchema.safeParse({ ...valid, lateFeeEnabled: true, lateFeeRate: '2,5' }).success,
    ).toBe(true);
  });
  it("payload IBAN'ı normalize eder", () => {
    const p = toBuildingPayload({ ...valid, lateFeeEnabled: true, lateFeeRate: '2,5' });
    expect(p).toMatchObject({
      iban: 'TR330006100519786457841326',
      default_monthly_dues: 1250,
      late_fee_rate: 2.5,
      address: null,
      manager_user_id: null,
    });
  });
});

describe('unit mapper', () => {
  const profile = {
    id: 'p1',
    full_name: 'Ayşe',
    email: 'a@b.co',
    phone: null,
    role: 'resident' as const,
    is_active: true,
  };
  const row: UnitRow = {
    id: 'u1',
    building_id: 'b1',
    block: 'A',
    floor: 2,
    door_no: '10',
    unit_type: '2+1',
    area_m2: '95.50',
    monthly_dues_amount: null,
    is_active: true,
    owner_profile_id: 'p1',
    owner: profile,
    unit_residents: [
      {
        id: 'r1',
        unit_id: 'u1',
        profile_id: 'p1',
        relationship: 'owner',
        is_active: true,
        profile,
      },
    ],
  };
  it('satırı domain nesnesine çevirir (numeric → number)', () => {
    const u = mapUnit(row);
    expect(u.areaM2).toBe(95.5);
    expect(u.monthlyDuesAmount).toBeNull();
    expect(u.owner?.fullName).toBe('Ayşe');
    expect(u.residents[0]?.profile?.email).toBe('a@b.co');
    expect(mapUnit({ ...row, unit_residents: null }).residents).toEqual([]);
  });
  it('etiket ve doğal sıralama', () => {
    expect(unitLabel({ block: 'A', doorNo: '3' })).toBe('A Blok Daire 3');
    expect(unitLabel({ block: null, doorNo: '7' })).toBe('Daire 7');
    const mk = (block: string | null, doorNo: string) =>
      mapUnit({ ...row, block, door_no: doorNo });
    const sorted = [mk('B', '1'), mk('A', '10'), mk('A', '2')].sort(compareUnits).map(unitLabel);
    expect(sorted).toEqual(['A Blok Daire 2', 'A Blok Daire 10', 'B Blok Daire 1']);
  });
});
