import { beforeAll, describe, expect, it } from 'vitest';
import { asUser, createWorld, type World } from './fixtures';

let w: World;
let periodId: string;
let chargeA: string; // alice / unit1
let chargeB: string; // bob / unit2

beforeAll(async () => {
  w = await createWorld();
}, 60_000);

const q = <T extends object = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  w.db.query<T>(sql, params);

describe('aidat tahakkuku', () => {
  it('yönetici dönem oluşturur; her aktif daire için borç üretilir', async () => {
    const r = await asUser(w.db, w.admin.authId, () =>
      q<{ id: string }>(
        `select public.generate_dues_period($1, '2026-12-15', '2026-12-31') as id`,
        [w.buildingId],
      ),
    );
    periodId = r.rows[0].id;
    const c = await q<{ id: string; unit_id: string; amount: string }>(
      `select id, unit_id, amount from public.dues_charges where dues_period_id = $1`,
      [periodId],
    );
    expect(c.rows).toHaveLength(2);
    chargeA = c.rows.find((x) => x.unit_id === w.unit1)!.id;
    chargeB = c.rows.find((x) => x.unit_id === w.unit2)!.id;
    expect(Number(c.rows[0].amount)).toBe(1000);
    const period = await q<{ period: string }>(
      `select period::text from public.dues_periods where id = $1`,
      [periodId],
    );
    expect(period.rows[0].period).toBe('2026-12-01');
  });

  it('aynı dönem iki kez tanımlanamaz', async () => {
    await expect(
      asUser(w.db, w.admin.authId, () =>
        q(`select public.generate_dues_period($1, '2026-12-01', '2026-12-31')`, [w.buildingId]),
      ),
    ).rejects.toThrow(/zaten tanımlanmış/);
  });

  it('sakin tahakkuk oluşturamaz', async () => {
    await expect(
      asUser(w.db, w.alice.authId, () =>
        q(`select public.generate_dues_period($1, '2027-01-01', '2027-01-31')`, [w.buildingId]),
      ),
    ).rejects.toThrow(/yetkiniz yok/);
  });

  it('sakin yalnızca kendi dairesinin borcunu görür', async () => {
    const a = await asUser(w.db, w.alice.authId, () =>
      q<{ unit_id: string }>(`select unit_id from public.v_dues_charges`),
    );
    expect(a.rows.map((r) => r.unit_id)).toEqual([w.unit1]);
    const s = await asUser(w.db, w.stranger.authId, () => q(`select * from public.v_dues_charges`));
    expect(s.rows).toHaveLength(0);
  });

  it('sakin borç tutarını değiştiremez / silemez', async () => {
    await asUser(w.db, w.alice.authId, async () => {
      const u = await q(`update public.dues_charges set amount = 1 where id = $1`, [chargeA]);
      expect(u.affectedRows).toBe(0);
      const d = await q(`delete from public.dues_charges where id = $1`, [chargeA]);
      expect(d.affectedRows).toBe(0);
    });
  });

  it('sakinlere bildirim gider', async () => {
    const n = await asUser(w.db, w.alice.authId, () =>
      q<{ type: string }>(`select type from public.notifications`),
    );
    expect(n.rows.map((r) => r.type)).toContain('dues');
  });
});

describe('ödeme bildirimi ve onay', () => {
  let paymentId: string;

  it('sakin kendi dairesi için ödeme bildirir; borç "Ödeme Bildirildi" olur, yöneticiye bildirim gider', async () => {
    const r = await asUser(w.db, w.alice.authId, () =>
      q<{ id: string }>(
        `insert into public.payments (unit_id, dues_charge_id, amount, payment_date, proof_url, description)
         values ($1, $2, 1000, current_date, $3, 'Havale') returning id`,
        [w.unit1, chargeA, `${w.alice.authId}/pay-1/dekont.jpg`],
      ),
    );
    paymentId = r.rows[0].id;
    const ch = await q<{ status: string }>(`select status from public.dues_charges where id = $1`, [
      chargeA,
    ]);
    expect(ch.rows[0].status).toBe('payment_reported');
    const n = await asUser(w.db, w.admin.authId, () =>
      q<{ title: string }>(`select title from public.notifications where type = 'payment'`),
    );
    expect(n.rows).toHaveLength(1);
  });

  it('sakin başka dairenin borcuna ödeme bildiremez', async () => {
    await expect(
      asUser(w.db, w.alice.authId, () =>
        q(
          `insert into public.payments (unit_id, dues_charge_id, amount, payment_date) values ($1, $2, 500, current_date)`,
          [w.unit2, chargeB],
        ),
      ),
    ).rejects.toThrow(/row-level security/);
    await expect(
      asUser(w.db, w.alice.authId, () =>
        q(
          `insert into public.payments (unit_id, dues_charge_id, amount, payment_date) values ($1, $2, 500, current_date)`,
          [w.unit1, chargeB],
        ),
      ),
    ).rejects.toThrow(/eşleşmiyor/);
  });

  it('aynı borç için ikinci bekleyen bildirim reddedilir', async () => {
    await expect(
      asUser(w.db, w.alice.authId, () =>
        q(
          `insert into public.payments (unit_id, dues_charge_id, amount, payment_date) values ($1, $2, 100, current_date)`,
          [w.unit1, chargeA],
        ),
      ),
    ).rejects.toThrow(/bekleyen bir ödeme/);
  });

  it('sakin kendi ödemesini onaylayamaz (UPDATE policy yok) ve RPC yetkisi yok', async () => {
    await asUser(w.db, w.alice.authId, async () => {
      const u = await q(`update public.payments set status = 'approved' where id = $1`, [
        paymentId,
      ]);
      expect(u.affectedRows).toBe(0);
    });
    await expect(
      asUser(w.db, w.alice.authId, () => q(`select public.review_payment($1, true)`, [paymentId])),
    ).rejects.toThrow(/yetkiniz yok/);
  });

  it('sakin onaylı gibi görünen ödeme ekleyemez', async () => {
    await expect(
      asUser(w.db, w.bob.authId, () =>
        q(
          `insert into public.payments (unit_id, dues_charge_id, amount, payment_date, status) values ($1, $2, 100, current_date, 'approved')`,
          [w.unit2, chargeB],
        ),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("bob alice'in ödemesini görmez", async () => {
    const r = await asUser(w.db, w.bob.authId, () => q(`select id from public.payments`));
    expect(r.rows).toHaveLength(0);
  });

  it('gerekçesiz red reddedilir', async () => {
    await expect(
      asUser(w.db, w.admin.authId, () =>
        q(`select public.review_payment($1, false, '  ')`, [paymentId]),
      ),
    ).rejects.toThrow(/gerekçe/);
  });

  it('yönetici onaylar: makbuz no, borç "Onaylandı", gelir kaydı oluşur', async () => {
    const r = await asUser(w.db, w.admin.authId, () =>
      q<{ status: string; receipt_no: string }>(
        `select status, receipt_no from public.review_payment($1, true, 'Hesapta görüldü')`,
        [paymentId],
      ),
    );
    expect(r.rows[0].status).toBe('approved');
    expect(r.rows[0].receipt_no).toMatch(/^MKB-\d{4}-\d{6}$/);

    const ch = await q<{ status: string; paid_amount: string }>(
      `select status, paid_amount from public.dues_charges where id = $1`,
      [chargeA],
    );
    expect(ch.rows[0].status).toBe('approved');
    expect(Number(ch.rows[0].paid_amount)).toBe(1000);

    const inc = await q<{ amount: string; category: string }>(
      `select amount, category from public.incomes where related_payment_id = $1`,
      [paymentId],
    );
    expect(inc.rows).toHaveLength(1);
    expect(inc.rows[0].category).toBe('dues_collection');

    const n = await asUser(w.db, w.alice.authId, () =>
      q<{ title: string }>(`select title from public.notifications where type = 'payment'`),
    );
    expect(n.rows[0].title).toBe('Ödemeniz onaylandı');
  });

  it('onaylanmış ödeme tekrar sonuçlandırılamaz; ödenmiş borca yeni bildirim yapılamaz', async () => {
    await expect(
      asUser(w.db, w.admin.authId, () =>
        q(`select public.review_payment($1, false, 'x')`, [paymentId]),
      ),
    ).rejects.toThrow(/zaten sonuçlandırılmış/);
    await expect(
      asUser(w.db, w.alice.authId, () =>
        q(
          `insert into public.payments (unit_id, dues_charge_id, amount, payment_date) values ($1, $2, 10, current_date)`,
          [w.unit1, chargeA],
        ),
      ),
    ).rejects.toThrow(/zaten ödenmiş/);
  });

  it('kısmi ödeme: borç bekliyor kalır, kalan tutar azalır; fazla tutar reddedilir', async () => {
    await expect(
      asUser(w.db, w.bob.authId, () =>
        q(
          `insert into public.payments (unit_id, dues_charge_id, amount, payment_date) values ($1, $2, 1500, current_date)`,
          [w.unit2, chargeB],
        ),
      ),
    ).rejects.toThrow(/aşamaz/);

    const p = await asUser(w.db, w.bob.authId, () =>
      q<{ id: string }>(
        `insert into public.payments (unit_id, dues_charge_id, amount, payment_date) values ($1, $2, 400, current_date) returning id`,
        [w.unit2, chargeB],
      ),
    );
    await asUser(w.db, w.admin.authId, () =>
      q(`select public.review_payment($1, true)`, [p.rows[0].id]),
    );
    const v = await asUser(w.db, w.bob.authId, () =>
      q<{ display_status: string; remaining_amount: string }>(
        `select display_status, remaining_amount from public.v_dues_charges where id = $1`,
        [chargeB],
      ),
    );
    expect(v.rows[0].display_status).toBe('pending');
    expect(Number(v.rows[0].remaining_amount)).toBe(600);
  });

  it('red: borç yeniden "Bekliyor" olur, gelir oluşmaz', async () => {
    const p = await asUser(w.db, w.bob.authId, () =>
      q<{ id: string }>(
        `insert into public.payments (unit_id, dues_charge_id, amount, payment_date) values ($1, $2, 100, current_date) returning id`,
        [w.unit2, chargeB],
      ),
    );
    const before = await q<{ n: string }>(`select count(*) n from public.incomes`);
    await asUser(w.db, w.admin.authId, () =>
      q(`select public.review_payment($1, false, 'Dekont okunmuyor')`, [p.rows[0].id]),
    );
    const ch = await q<{ status: string }>(`select status from public.dues_charges where id = $1`, [
      chargeB,
    ]);
    expect(ch.rows[0].status).toBe('pending');
    const after = await q<{ n: string }>(`select count(*) n from public.incomes`);
    expect(after.rows[0].n).toBe(before.rows[0].n);
    const n = await asUser(w.db, w.bob.authId, () =>
      q<{ body: string }>(`select body from public.notifications where title like '%reddedildi%'`),
    );
    expect(n.rows[0].body).toBe('Dekont okunmuyor');
  });
});

describe('gecikme faizi ve "Gecikti" durumu', () => {
  it('vadesi geçen borç "Gecikti" görünür; faiz kapalıyken 0, açıkken oranla hesaplanır', async () => {
    const c = await asUser(w.db, w.admin.authId, () =>
      q<{ id: string }>(
        `insert into public.dues_charges (unit_id, charge_type, amount, description, due_date)
         values ($1, 'extra', 1000, 'Otopark', current_date - 45) returning id`,
        [w.unit2],
      ),
    );
    const id = c.rows[0].id;
    let v = await asUser(w.db, w.bob.authId, () =>
      q<{ display_status: string; late_fee: string; total_due?: string }>(
        `select display_status, late_fee from public.v_dues_charges where id = $1`,
        [id],
      ),
    );
    expect(v.rows[0].display_status).toBe('overdue');
    expect(Number(v.rows[0].late_fee)).toBe(0);

    await q(
      `update public.buildings set late_fee_enabled = true, late_fee_rate = 2 where id = $1`,
      [w.buildingId],
    );
    v = await asUser(w.db, w.bob.authId, () =>
      q<{ display_status: string; late_fee: string; total_due: string }>(
        `select display_status, late_fee, total_due from public.v_dues_charges where id = $1`,
        [id],
      ),
    );
    expect(Number(v.rows[0].late_fee)).toBe(40); // 45 gün => 2 başlamış ay × %2 × 1000
    expect(Number(v.rows[0].total_due)).toBe(1040);
    await q(`update public.buildings set late_fee_enabled = false where id = $1`, [w.buildingId]);
  });
});

describe('gider dağıtımı (eşit)', () => {
  it('kuruş farkı ilk daireye eklenir; toplam gider tutarına eşittir; ikinci kez dağıtılamaz', async () => {
    const e = await asUser(w.db, w.admin.authId, () =>
      q<{ id: string }>(
        `insert into public.expenses (building_id, category, amount, expense_date, description)
         values ($1, 'elevator', 100.01, '2026-12-05', 'Asansör bakımı') returning id`,
        [w.buildingId],
      ),
    );
    const n = await asUser(w.db, w.admin.authId, () =>
      q<{ n: number }>(`select public.distribute_expense($1, '2026-12-31') as n`, [e.rows[0].id]),
    );
    expect(n.rows[0].n).toBe(2);
    const ch = await q<{ amount: string }>(
      `select amount from public.dues_charges where expense_id = $1 order by amount desc`,
      [e.rows[0].id],
    );
    expect(ch.rows.map((r) => Number(r.amount))).toEqual([50.01, 50]);
    await expect(
      asUser(w.db, w.admin.authId, () =>
        q(`select public.distribute_expense($1, '2026-12-31')`, [e.rows[0].id]),
      ),
    ).rejects.toThrow(/zaten dağıtılmış/);
  });

  it('desteklenmeyen dağıtım yöntemi hata verir; sakin gider göremez/ekleyemez', async () => {
    const e = await q<{ id: string }>(
      `insert into public.expenses (building_id, category, amount, expense_date) values ($1, 'water', 10, '2026-12-05') returning id`,
      [w.buildingId],
    );
    await expect(
      asUser(w.db, w.admin.authId, () =>
        q(`select public.distribute_expense($1, '2026-12-31', 'area')`, [e.rows[0].id]),
      ),
    ).rejects.toThrow(/desteklenmiyor/);
    const seen = await asUser(w.db, w.alice.authId, () => q(`select * from public.expenses`));
    expect(seen.rows).toHaveLength(0);
    await expect(
      asUser(w.db, w.alice.authId, () =>
        q(
          `insert into public.expenses (building_id, category, amount, expense_date) values ($1, 'other', 5, '2026-12-05')`,
          [w.buildingId],
        ),
      ),
    ).rejects.toThrow(/row-level security/);
    const inc = await asUser(w.db, w.alice.authId, () => q(`select * from public.incomes`));
    expect(inc.rows).toHaveLength(0);
  });
});

describe('arıza talepleri', () => {
  let reqId: string;

  it('sakin talep açar; yöneticiye bildirim gider', async () => {
    const r = await asUser(w.db, w.alice.authId, () =>
      q<{ id: string }>(
        `insert into public.maintenance_requests (building_id, unit_id, created_by, title, description, category, priority)
         values ($1, $2, $3, 'Asansör çalışmıyor', 'Zemin katta takılı', 'elevator', 'high') returning id`,
        [w.buildingId, w.unit1, w.alice.profileId],
      ),
    );
    reqId = r.rows[0].id;
    const n = await asUser(w.db, w.admin.authId, () =>
      q(`select * from public.notifications where related_id = $1`, [reqId]),
    );
    expect(n.rows).toHaveLength(1);
  });

  it('sakin başkası adına veya atanmış/tamamlanmış olarak talep açamaz; atanmamış kullanıcı açamaz', async () => {
    await expect(
      asUser(w.db, w.alice.authId, () =>
        q(
          `insert into public.maintenance_requests (building_id, unit_id, created_by, title) values ($1, $2, $3, 'Sahte')`,
          [w.buildingId, w.unit1, w.bob.profileId],
        ),
      ),
    ).rejects.toThrow(/row-level security/);
    await expect(
      asUser(w.db, w.alice.authId, () =>
        q(
          `insert into public.maintenance_requests (building_id, unit_id, created_by, title, status) values ($1, $2, $3, 'Sahte', 'completed')`,
          [w.buildingId, w.unit1, w.alice.profileId],
        ),
      ),
    ).rejects.toThrow(/row-level security/);
    await expect(
      asUser(w.db, w.stranger.authId, () =>
        q(
          `insert into public.maintenance_requests (building_id, created_by, title) values ($1, $2, 'Spam')`,
          [w.buildingId, w.stranger.profileId],
        ),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("teknisyen atanmadan göremez; bob alice'in talebini göremez", async () => {
    const v = await asUser(w.db, w.vendor.authId, () =>
      q(`select id from public.maintenance_requests`),
    );
    expect(v.rows).toHaveLength(0);
    const b = await asUser(w.db, w.bob.authId, () =>
      q(`select id from public.maintenance_requests`),
    );
    expect(b.rows).toHaveLength(0);
  });

  it('sakin durumu doğrudan değiştiremez; yönetici RPC dışında güncelleyemez', async () => {
    await asUser(w.db, w.alice.authId, async () => {
      const u = await q(
        `update public.maintenance_requests set status = 'completed' where id = $1`,
        [reqId],
      );
      expect(u.affectedRows).toBe(0);
    });
    await asUser(w.db, w.admin.authId, async () => {
      const u = await q(
        `update public.maintenance_requests set status = 'completed' where id = $1`,
        [reqId],
      );
      expect(u.affectedRows).toBe(0);
    });
  });

  it('yönetici yalnızca teknisyen rolündeki kullanıcıya atayabilir', async () => {
    await expect(
      asUser(w.db, w.admin.authId, () =>
        q(`select public.assign_maintenance_request($1, $2)`, [reqId, w.bob.profileId]),
      ),
    ).rejects.toThrow(/teknisyen/);
    await expect(
      asUser(w.db, w.alice.authId, () =>
        q(`select public.assign_maintenance_request($1, $2)`, [reqId, w.vendor.profileId]),
      ),
    ).rejects.toThrow(/yetkiniz yok/);
  });

  it('atama → teknisyen görür; sakin ve teknisyen birbirinin adını görür; sakine bildirim gider', async () => {
    await asUser(w.db, w.admin.authId, () =>
      q(`select public.assign_maintenance_request($1, $2)`, [reqId, w.vendor.profileId]),
    );
    const v = await asUser(w.db, w.vendor.authId, () =>
      q<{ status: string }>(`select status from public.maintenance_requests`),
    );
    expect(v.rows).toEqual([{ status: 'assigned' }]);
    const names = await asUser(w.db, w.alice.authId, () =>
      q<{ full_name: string }>(`select full_name from public.profiles order by full_name`),
    );
    expect(names.rows.map((r) => r.full_name)).toEqual(['Alice Sakin', 'Usta Teknisyen']);
    const n = await asUser(w.db, w.alice.authId, () =>
      q<{ title: string }>(`select title from public.notifications where type = 'maintenance'`),
    );
    expect(n.rows[0].title).toBe('Arıza talebi: Atandı');
    const unit = await asUser(w.db, w.vendor.authId, () => q(`select id from public.units`));
    expect(unit.rows).toHaveLength(1);
  });

  it('geçersiz geçiş ve yetkisiz geçişler reddedilir', async () => {
    await expect(
      asUser(w.db, w.vendor.authId, () =>
        q(`select public.update_maintenance_status($1, 'completed')`, [reqId]),
      ),
    ).rejects.toThrow(/geçişi yapılamaz/);
    await expect(
      asUser(w.db, w.alice.authId, () =>
        q(`select public.update_maintenance_status($1, 'in_progress')`, [reqId]),
      ),
    ).rejects.toThrow(/yetkiniz yok/);
    await expect(
      asUser(w.db, w.bob.authId, () =>
        q(`select public.update_maintenance_status($1, 'cancelled')`, [reqId]),
      ),
    ).rejects.toThrow(/yetkiniz yok/);
  });

  it('teknisyen İşlemde → Tamamlandı; yorum ekleyebilir; sakin yorumları görür', async () => {
    await asUser(w.db, w.vendor.authId, () =>
      q(`select public.update_maintenance_status($1, 'in_progress', 'Yola çıktım')`, [reqId]),
    );
    await asUser(w.db, w.vendor.authId, () =>
      q(`select public.update_maintenance_status($1, 'completed', 'Halat değişti', $2)`, [
        reqId,
        `${w.vendor.authId}/${reqId}/foto.jpg`,
      ]),
    );
    await asUser(w.db, w.alice.authId, () =>
      q(
        `insert into public.maintenance_updates (maintenance_request_id, user_id, message) values ($1, $2, 'Teşekkürler')`,
        [reqId, w.alice.profileId],
      ),
    );
    const u = await asUser(w.db, w.alice.authId, () =>
      q<{ status: string | null }>(
        `select status from public.maintenance_updates order by created_at, id`,
      ),
    );
    expect(u.rows.map((r) => r.status)).toEqual(['assigned', 'in_progress', 'completed', null]);
    const req = await q<{ status: string; completed_at: string | null }>(
      `select status, completed_at from public.maintenance_requests where id = $1`,
      [reqId],
    );
    expect(req.rows[0].status).toBe('completed');
    expect(req.rows[0].completed_at).not.toBeNull();
  });

  it('tamamlanmış talep tekrar açılamaz', async () => {
    await expect(
      asUser(w.db, w.admin.authId, () =>
        q(`select public.update_maintenance_status($1, 'cancelled')`, [reqId]),
      ),
    ).rejects.toThrow(/geçişi yapılamaz/);
  });

  it('sakin açık talebini iptal edebilir', async () => {
    const r = await asUser(w.db, w.bob.authId, () =>
      q<{ id: string }>(
        `insert into public.maintenance_requests (building_id, unit_id, created_by, title) values ($1, $2, $3, 'Kapı zili') returning id`,
        [w.buildingId, w.unit2, w.bob.profileId],
      ),
    );
    await asUser(w.db, w.bob.authId, () =>
      q(`select public.update_maintenance_status($1, 'cancelled', 'Vazgeçtim')`, [r.rows[0].id]),
    );
    const s = await q<{ status: string }>(
      `select status from public.maintenance_requests where id = $1`,
      [r.rows[0].id],
    );
    expect(s.rows[0].status).toBe('cancelled');
  });
});

describe('duyurular ve bildirimler', () => {
  it("acil duyuru sakinlere push'lu bildirim üretir; normal duyuru push üretmez; yalnızca yönetici yayınlar", async () => {
    await expect(
      asUser(w.db, w.alice.authId, () =>
        q(
          `insert into public.announcements (building_id, title, body) values ($1, 'Sahte duyuru', 'x')`,
          [w.buildingId],
        ),
      ),
    ).rejects.toThrow(/row-level security/);

    await asUser(w.db, w.admin.authId, async () => {
      await q(
        `insert into public.announcements (building_id, title, body, importance, created_by) values ($1, 'Su kesintisi', 'Yarın 10-14 arası', 'urgent', $2)`,
        [w.buildingId, w.admin.profileId],
      );
      await q(
        `insert into public.announcements (building_id, title, body, created_by) values ($1, 'Toplantı notu', 'Detay', $2)`,
        [w.buildingId, w.admin.profileId],
      );
    });
    const n = await asUser(w.db, w.alice.authId, () =>
      q<{ title: string; send_push: boolean }>(
        `select title, send_push from public.notifications where type = 'announcement' order by title`,
      ),
    );
    expect(n.rows).toEqual([
      { title: 'ACİL: Su kesintisi', send_push: true },
      { title: 'Toplantı notu', send_push: false },
    ]);
    const outsider = await asUser(w.db, w.stranger.authId, () =>
      q(`select * from public.notifications`),
    );
    expect(outsider.rows).toHaveLength(0);
  });

  it('sakin duyuruları okur; atanmamış kullanıcı okuyamaz; gelecekteki duyuru gizli', async () => {
    await q(
      `insert into public.announcements (building_id, title, body, published_at) values ($1, 'Gelecek duyuru', 'x', now() + interval '1 day')`,
      [w.buildingId],
    );
    const a = await asUser(w.db, w.bob.authId, () =>
      q<{ title: string }>(`select title from public.announcements`),
    );
    expect(a.rows.map((r) => r.title).sort()).toEqual(['Su kesintisi', 'Toplantı notu']);
    const s = await asUser(w.db, w.stranger.authId, () => q(`select * from public.announcements`));
    expect(s.rows).toHaveLength(0);
  });

  it('bildirimde yalnızca is_read değiştirilebilir; başkasının bildirimine dokunulamaz', async () => {
    const mine = await asUser(w.db, w.alice.authId, () =>
      q<{ id: string }>(`select id from public.notifications limit 1`),
    );
    const id = mine.rows[0].id;
    await asUser(w.db, w.alice.authId, () =>
      q(`update public.notifications set is_read = true where id = $1`, [id]),
    );
    await expect(
      asUser(w.db, w.alice.authId, () =>
        q(`update public.notifications set title = 'x' where id = $1`, [id]),
      ),
    ).rejects.toThrow(/permission denied/);
    await asUser(w.db, w.bob.authId, async () => {
      const r = await q(`update public.notifications set is_read = true where id = $1`, [id]);
      expect(r.affectedRows).toBe(0);
    });
    await expect(
      asUser(w.db, w.alice.authId, () =>
        q(`insert into public.notifications (user_id, title) values ($1, 'sahte')`, [
          w.alice.profileId,
        ]),
      ),
    ).rejects.toThrow(/row-level security/);
  });
});

describe("storage policy'leri", () => {
  const insertObj = (bucket: string, name: string) =>
    q(`insert into storage.objects (bucket_id, name) values ($1, $2)`, [bucket, name]);

  it('sakin yalnızca kendi klasörüne yükler', async () => {
    await asUser(w.db, w.alice.authId, () =>
      insertObj('payment-proofs', `${w.alice.authId}/pay-1/dekont.jpg`),
    );
    await expect(
      asUser(w.db, w.alice.authId, () =>
        insertObj('payment-proofs', `${w.bob.authId}/pay-9/dekont.jpg`),
      ),
    ).rejects.toThrow(/row-level security/);
    await expect(
      asUser(w.db, w.alice.authId, () =>
        insertObj('expense-receipts', `${w.alice.authId}/x/fatura.pdf`),
      ),
    ).rejects.toThrow(/row-level security/);
    await expect(
      asUser(w.db, w.stranger.authId, () =>
        insertObj('payment-proofs', `${w.stranger.authId}/x/a.jpg`),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it('dekontu yükleyen ve yönetici okur; başkası okuyamaz', async () => {
    const name = `${w.alice.authId}/pay-1/dekont.jpg`;
    const read = (id: string) =>
      asUser(w.db, id, () =>
        q(`select name from storage.objects where bucket_id = 'payment-proofs' and name = $1`, [
          name,
        ]),
      );
    expect((await read(w.alice.authId)).rows).toHaveLength(1);
    expect((await read(w.admin.authId)).rows).toHaveLength(1);
    expect((await read(w.bob.authId)).rows).toHaveLength(0);
    expect((await read(w.vendor.authId)).rows).toHaveLength(0);
  });

  it('arıza fotoğrafını atanan teknisyen okur; atanmamış teknisyen/başka sakin okuyamaz', async () => {
    const req = await q<{ id: string }>(
      `select id from public.maintenance_requests where title = 'Asansör çalışmıyor'`,
    );
    const name = `${w.alice.authId}/${req.rows[0].id}/foto.jpg`;
    await asUser(w.db, w.alice.authId, () => insertObj('maintenance-photos', name));
    await q(`update public.maintenance_requests set photo_url = $1 where id = $2`, [
      name,
      req.rows[0].id,
    ]);
    const read = (id: string) =>
      asUser(w.db, id, () => q(`select name from storage.objects where name = $1`, [name]));
    expect((await read(w.vendor.authId)).rows).toHaveLength(1);
    expect((await read(w.bob.authId)).rows).toHaveLength(0);
  });
});
