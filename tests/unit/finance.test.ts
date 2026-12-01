import { describe, expect, it } from 'vitest';
import { monthEnd, monthStart, parseDateInput, shiftMonth, todayIso } from '@/lib/dates';
import {
  buildStoragePath,
  extOf,
  isImagePath,
  mimeFromName,
  validatePickedFile,
} from '@/lib/files';
import { paymentFormSchema } from '@/features/dues/paymentForm';
import { summarizeCharges } from '@/features/dues/selectors';
import { mapCharge, mapPayment, type ChargeRow, type PaymentRow } from '@/types/finance';

describe('tarih yardımcıları', () => {
  it('parseDateInput gerçek tarihleri çevirir, geçersizleri reddeder', () => {
    expect(parseDateInput('05.03.2026')).toBe('2026-03-05');
    expect(parseDateInput('5/3/2026')).toBe('2026-03-05');
    expect(parseDateInput('29.02.2028')).toBe('2028-02-29');
    expect(parseDateInput('29.02.2026')).toBeNull();
    expect(parseDateInput('31.04.2026')).toBeNull();
    expect(parseDateInput('2026-03-05')).toBeNull();
    expect(parseDateInput('abc')).toBeNull();
  });
  it('ay işlemleri', () => {
    expect(monthStart('2026-12-17')).toBe('2026-12-01');
    expect(shiftMonth('2026-12-01', 1)).toBe('2027-01-01');
    expect(shiftMonth('2026-01-01', -1)).toBe('2025-12-01');
    expect(shiftMonth('2026-03-01', -14)).toBe('2025-01-01');
    expect(monthEnd('2026-02-10')).toBe('2026-02-28');
    expect(monthEnd('2028-02-01')).toBe('2028-02-29');
    expect(todayIso(new Date(2026, 0, 9))).toBe('2026-01-09');
  });
});

describe('dosya yardımcıları', () => {
  it('uzantı ve mime', () => {
    expect(extOf('a/b/Dekont.JPG?x=1')).toBe('jpg');
    expect(mimeFromName('x.pdf')).toBe('application/pdf');
    expect(mimeFromName('x.exe')).toBeNull();
    expect(isImagePath('u/r/f.heic')).toBe(true);
    expect(isImagePath('u/r/f.pdf')).toBe(false);
  });
  it('storage yolu <uid>/<kayıt>/<dosya>.<uzantı>', () => {
    expect(buildStoragePath('uid', 'rec', 'file', 'image/jpeg')).toBe('uid/rec/file.jpg');
    expect(() => buildStoragePath('u', 'r', 'f', 'text/plain')).toThrow();
  });
  it('dosya doğrulama', () => {
    const f = { uri: 'file://x', name: 'x', mimeType: 'image/png', size: 1000 };
    expect(validatePickedFile(f, { allowPdf: false })).toBeNull();
    expect(validatePickedFile({ ...f, mimeType: 'application/pdf' }, { allowPdf: false })).toMatch(
      /yalnızca fotoğraf/,
    );
    expect(
      validatePickedFile({ ...f, mimeType: 'application/pdf' }, { allowPdf: true }),
    ).toBeNull();
    expect(validatePickedFile({ ...f, size: 11 * 1024 * 1024 }, { allowPdf: true })).toMatch(
      /10 MB/,
    );
    expect(validatePickedFile({ ...f, mimeType: 'text/plain' }, { allowPdf: true })).toMatch(
      /desteklenmiyor/,
    );
  });
});

const row = (o: Partial<ChargeRow>): ChargeRow => ({
  id: 'c',
  dues_period_id: 'p',
  unit_id: 'u',
  expense_id: null,
  charge_type: 'dues',
  description: null,
  amount: '1000.00',
  paid_amount: '0',
  late_fee: '0',
  total_due: '1000.00',
  remaining_amount: '1000.00',
  due_date: '2026-12-20',
  status: 'pending',
  display_status: 'pending',
  ...o,
});

describe('summarizeCharges', () => {
  const charges = [
    mapCharge(row({ id: '1' })),
    mapCharge(
      row({
        id: '2',
        due_date: '2026-11-20',
        display_status: 'overdue',
        late_fee: '40',
        total_due: '1040',
        remaining_amount: '1040',
      }),
    ),
    mapCharge(
      row({
        id: '3',
        display_status: 'payment_reported',
        status: 'payment_reported',
        remaining_amount: '250.50',
      }),
    ),
    mapCharge(
      row({
        id: '4',
        status: 'approved',
        display_status: 'approved',
        paid_amount: '1000',
        remaining_amount: '0',
        due_date: '2026-10-20',
      }),
    ),
  ];
  it('açık, geciken, bu ay ve onay bekleyen tutarları hesaplar', () => {
    const s = summarizeCharges(charges, '2026-12-05');
    expect(s.open.map((c) => c.id)).toEqual(['1', '2', '3']);
    expect(s.paid.map((c) => c.id)).toEqual(['4']);
    expect(s.totalOpen).toBe(2290.5);
    expect(s.thisMonth).toBe(1250.5);
    expect(s.dueNow).toBe(2290.5);
    expect(s.overdue).toBe(1040);
    expect(s.overdueCount).toBe(1);
    expect(s.awaitingApproval).toBe(250.5);
  });
  it('boş listede sıfır döner', () => {
    expect(summarizeCharges([], '2026-12-05')).toMatchObject({
      totalOpen: 0,
      thisMonth: 0,
      overdue: 0,
    });
  });
});

describe('mapPayment', () => {
  it('ilişkili alanları ve numeric değerleri çevirir', () => {
    const r: PaymentRow = {
      id: 'p',
      unit_id: 'u',
      dues_charge_id: 'c',
      amount: '500.00',
      payment_date: '2026-12-01',
      method: 'bank_transfer',
      description: null,
      proof_url: 'a/b/c.jpg',
      status: 'pending',
      reported_by: 'r',
      review_note: null,
      reviewed_at: null,
      receipt_no: null,
      receipt_url: null,
      created_at: '2026-12-01T10:00:00Z',
      unit: { block: 'A', door_no: '3' },
      reporter: { full_name: 'Ayşe' },
      charge: { description: '12.2026 aidatı' },
    };
    const p = mapPayment(r);
    expect(p.amount).toBe(500);
    expect(p.unit).toEqual({ block: 'A', doorNo: '3' });
    expect(p.reporterName).toBe('Ayşe');
    expect(p.chargeDescription).toBe('12.2026 aidatı');
  });
});

describe('paymentFormSchema', () => {
  const schema = paymentFormSchema(1000, '2026-12-05');
  const ok = { amount: '1.000,00', paymentDate: '05.12.2026', description: '' };
  const msgs = (v: unknown) => schema.safeParse(v).error?.issues.map((i) => i.message) ?? [];
  it('geçerli bildirimi kabul eder (kısmi ödeme dahil)', () => {
    expect(schema.safeParse(ok).success).toBe(true);
    expect(schema.safeParse({ ...ok, amount: '250,5' }).success).toBe(true);
  });
  it('kalan borcu aşan, sıfır veya geçersiz tutarı reddeder', () => {
    expect(msgs({ ...ok, amount: '1.000,01' })).toContain('Tutar kalan borcu aşamaz');
    expect(msgs({ ...ok, amount: '0' })).toContain('Tutar sıfırdan büyük olmalıdır');
    expect(msgs({ ...ok, amount: 'abc' })).toContain('Geçerli bir tutar girin (örn. 1.250,00)');
  });
  it('geçersiz veya gelecekteki tarihi reddeder', () => {
    expect(msgs({ ...ok, paymentDate: '31.02.2026' })).toContain(
      'Tarihi GG.AA.YYYY biçiminde girin (örn. 05.12.2026)',
    );
    expect(msgs({ ...ok, paymentDate: '06.12.2026' })).toContain('Ödeme tarihi gelecekte olamaz');
  });
});

describe('ledger', () => {
  const exp = (id: string, amount: number, date: string) => ({
    id,
    buildingId: 'b',
    category: 'water' as const,
    amount,
    expenseDate: date,
    description: null,
    receiptPath: null,
    distributedAt: null,
  });
  const inc = (id: string, amount: number, date: string) => ({
    id,
    buildingId: 'b',
    category: 'other' as const,
    amount,
    incomeDate: date,
    description: null,
    relatedPaymentId: null,
  });
  it('özet ve sıralama', async () => {
    const { summarizeLedger, toLedgerEntries } = await import('@/features/finance/selectors');
    expect(
      summarizeLedger(
        [exp('e1', 100.1, '2026-12-02'), exp('e2', 50.2, '2026-12-09')],
        [inc('i1', 1000, '2026-12-05')],
      ),
    ).toEqual({ income: 1000, expense: 150.3, net: 849.7 });
    const entries = toLedgerEntries([exp('e1', 1, '2026-12-02')], [inc('i1', 2, '2026-12-05')], {
      expense: () => 'g',
      income: () => 'ge',
    });
    expect(entries.map((e) => e.id)).toEqual(['i1', 'e1']);
  });
});

describe('rapor yardımcıları', () => {
  it('yıllık toplam ve mapper', async () => {
    const { sumYear, mapCollection, mapUnpaid } = await import('@/types/reports');
    expect(
      sumYear([
        { month: 1, income: 1000.1, expense: 300 },
        { month: 2, income: 0, expense: 50.05 },
      ]),
    ).toEqual({ income: 1000.1, expense: 350.05, net: 650.05 });
    const c = mapCollection({
      period_id: 'p',
      period_start: '2026-12-01',
      total_charged: '2000.00',
      total_collected: '1000.00',
      collection_rate: '50.0',
      units_total: 2,
      units_paid: 1,
      units_reported: 1,
      units_overdue: 0,
      units_pending: 0,
    });
    expect([c.rate, c.totalCollected, c.unitsPaid]).toEqual([50, 1000, 1]);
    expect(
      mapUnpaid({
        unit_id: 'u',
        open_count: 2,
        remaining_total: '1250.50',
        overdue_total: '0',
        oldest_due_date: '2026-12-31',
      }).remainingTotal,
    ).toBe(1250.5);
  });
});
