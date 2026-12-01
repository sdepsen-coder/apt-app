import { beforeAll, describe, expect, it } from 'vitest';
import { asUser, createWorld, type World } from './fixtures';

let w: World;
let chargeA: string;
let chargeB: string;
let paymentA: string;

beforeAll(async () => {
  w = await createWorld();
  const first = new Date();
  const periodStart = `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, '0')}-01`;
  const due = new Date(first.getFullYear(), first.getMonth() + 1, 0).toISOString().slice(0, 10);
  await asUser(w.db, w.admin.authId, () =>
    w.db.query(`select public.generate_dues_period($1, $2, $3)`, [w.buildingId, periodStart, due]),
  );
  const c = await w.db.query<{ id: string; unit_id: string }>(
    `select id, unit_id from public.dues_charges`,
  );
  chargeA = c.rows.find((r) => r.unit_id === w.unit1)!.id;
  chargeB = c.rows.find((r) => r.unit_id === w.unit2)!.id;
}, 60_000);

const q = <T extends object = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  w.db.query<T>(sql, params);
const thisMonth = () => new Date().toISOString().slice(0, 7) + '-01';

describe('ek borç RPC', () => {
  it('yönetici ek borç ekler ve sakine bildirim gider; sakin ekleyemez; geçersiz tutar reddedilir', async () => {
    const r = await asUser(w.db, w.admin.authId, () =>
      q<{ id: string }>(
        `select public.add_extra_charge($1, 250.50, 'Otopark ücreti', current_date + 10) as id`,
        [w.unit2],
      ),
    );
    const c = await asUser(w.db, w.bob.authId, () =>
      q<{ amount: string; charge_type: string }>(
        `select amount, charge_type from public.v_dues_charges where id = $1`,
        [r.rows[0].id],
      ),
    );
    expect(c.rows[0]).toEqual({ amount: '250.50', charge_type: 'extra' });
    const n = await asUser(w.db, w.bob.authId, () =>
      q(`select 1 from public.notifications where title = 'Yeni borç eklendi'`),
    );
    expect(n.rows.length).toBeGreaterThan(0);

    await expect(
      asUser(w.db, w.alice.authId, () =>
        q(`select public.add_extra_charge($1, 10, 'x', current_date)`, [w.unit1]),
      ),
    ).rejects.toThrow(/yetkiniz yok/);
    await expect(
      asUser(w.db, w.admin.authId, () =>
        q(`select public.add_extra_charge($1, 0, 'x', current_date)`, [w.unit1]),
      ),
    ).rejects.toThrow(/Tutar/);
    await expect(
      asUser(w.db, w.admin.authId, () =>
        q(`select public.add_extra_charge($1, 5, '  ', current_date)`, [w.unit1]),
      ),
    ).rejects.toThrow(/Açıklama/);
  });
});

describe('makbuz dosyası ve tahsilat raporu', () => {
  it('onayda makbuz yolu saklanır; sakin makbuz ve dekontunu okur, diğer sakin okuyamaz', async () => {
    const p = await asUser(w.db, w.alice.authId, () =>
      q<{ id: string }>(
        `insert into public.payments (unit_id, dues_charge_id, amount, payment_date, proof_url)
         values ($1, $2, 1000, current_date, $3) returning id`,
        [w.unit1, chargeA, `${w.alice.authId}/p1/dekont.pdf`],
      ),
    );
    paymentA = p.rows[0].id;
    const r = await asUser(w.db, w.admin.authId, () =>
      q<{ receipt_url: string; receipt_no: string }>(
        `select receipt_url, receipt_no from public.review_payment($1, true, null, $2)`,
        [paymentA, `${w.admin.authId}/${paymentA}/makbuz.pdf`],
      ),
    );
    expect(r.rows[0].receipt_url).toBe(`${w.admin.authId}/${paymentA}/makbuz.pdf`);
    await q(`insert into storage.objects (bucket_id, name) values ('payment-receipts', $1)`, [
      r.rows[0].receipt_url,
    ]);
    const read = (id: string) =>
      asUser(w.db, id, () =>
        q(`select name from storage.objects where bucket_id = 'payment-receipts'`),
      );
    expect((await read(w.alice.authId)).rows).toHaveLength(1);
    expect((await read(w.bob.authId)).rows).toHaveLength(0);
  });

  it('report_collection: tutar, oran ve durum sayıları', async () => {
    const pending = await asUser(w.db, w.bob.authId, () =>
      q<{ id: string }>(
        `insert into public.payments (unit_id, dues_charge_id, amount, payment_date) values ($1, $2, 500, current_date) returning id`,
        [w.unit2, chargeB],
      ),
    );
    expect(pending.rows).toHaveLength(1);
    const r = await asUser(w.db, w.admin.authId, () =>
      q<Record<string, string | number>>(`select * from public.report_collection($1)`, [
        thisMonth(),
      ]),
    );
    const row = r.rows[0]!;
    expect(Number(row.total_charged)).toBe(2000);
    expect(Number(row.total_collected)).toBe(1000);
    expect(Number(row.collection_rate)).toBe(50);
    expect([row.units_total, row.units_paid, row.units_reported, row.units_pending]).toEqual([
      2, 1, 1, 0,
    ]);
  });

  it('boş ay için sıfır döner', async () => {
    const r = await asUser(w.db, w.admin.authId, () =>
      q<Record<string, string | number | null>>(
        `select * from public.report_collection('2020-01-15')`,
      ),
    );
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0]!.period_id).toBeNull();
    expect(Number(r.rows[0]!.collection_rate)).toBe(0);
  });

  it('report_unpaid_units: açık bakiye (ek borç dahil), tamamen ödenen daire yok', async () => {
    const r = await asUser(w.db, w.admin.authId, () =>
      q<{ unit_id: string; remaining_total: string; open_count: number }>(
        `select unit_id, remaining_total, open_count from public.report_unpaid_units()`,
      ),
    );
    expect(r.rows.map((x) => x.unit_id)).toEqual([w.unit2]);
    expect(Number(r.rows[0]!.remaining_total)).toBe(1250.5);
    expect(r.rows[0]!.open_count).toBe(2);
  });

  it('report_income_expense: yıllık 12 ay, gelir ve gider toplamları', async () => {
    const year = new Date().getFullYear();
    const month = new Date().getMonth() + 1;
    await q(
      `insert into public.expenses (building_id, category, amount, expense_date) values ($1, 'cleaning', 300, current_date)`,
      [w.buildingId],
    );
    const r = await asUser(w.db, w.admin.authId, () =>
      q<{ month_no: number; income: string; expense: string }>(
        `select * from public.report_income_expense($1) order by month_no`,
        [year],
      ),
    );
    expect(r.rows).toHaveLength(12);
    const m = r.rows[month - 1]!;
    expect([Number(m.income), Number(m.expense)]).toEqual([1000, 300]);
  });

  it('report_maintenance_status: tüm durumlar sıfırla birlikte listelenir', async () => {
    await q(
      `insert into public.maintenance_requests (building_id, unit_id, created_by, title) values ($1, $2, $3, 'Test arıza')`,
      [w.buildingId, w.unit1, w.alice.profileId],
    );
    const r = await asUser(w.db, w.admin.authId, () =>
      q<{ status: string; total: number }>(`select * from public.report_maintenance_status()`),
    );
    expect(r.rows.map((x) => x.status)).toEqual([
      'open',
      'assigned',
      'in_progress',
      'completed',
      'cancelled',
    ]);
    expect(r.rows[0]!.total).toBe(1);
  });

  it('raporlar yalnızca yöneticiye açık', async () => {
    for (const fn of [
      'report_collection(current_date)',
      'report_unpaid_units()',
      'report_income_expense(2026)',
      'report_maintenance_status()',
    ]) {
      await expect(
        asUser(w.db, w.alice.authId, () => q(`select * from public.${fn}`)),
      ).rejects.toThrow(/yetkiniz yok/);
      await expect(asUser(w.db, null, () => q(`select * from public.${fn}`))).rejects.toThrow(
        /permission denied/,
      );
    }
  });
});
