import { beforeAll, describe, expect, it } from 'vitest';
import { asUser, createWorld, type World } from './fixtures';

let w: World;
beforeAll(async () => {
  w = await createWorld();
}, 60_000);

const q = <T extends object = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  w.db.query<T>(sql, params);

describe('daire yönetimi', () => {
  it('yönetici daire ekler/günceller; sakin ekleyemez/güncelleyemez', async () => {
    const r = await asUser(w.db, w.admin.authId, () =>
      q<{ id: string }>(
        `insert into public.units (building_id, block, floor, door_no, unit_type, area_m2, monthly_dues_amount)
         values ($1, 'B', 2, '5', '2+1', 95.5, 1500) returning id`,
        [w.buildingId],
      ),
    );
    await asUser(w.db, w.admin.authId, () =>
      q(`update public.units set unit_type = '3+1' where id = $1`, [r.rows[0].id]),
    );
    await expect(
      asUser(w.db, w.alice.authId, () =>
        q(`insert into public.units (building_id, door_no) values ($1, '99')`, [w.buildingId]),
      ),
    ).rejects.toThrow(/row-level security/);
    await asUser(w.db, w.alice.authId, async () => {
      const u = await q(`update public.units set unit_type = 'x' where id = $1`, [w.unit1]);
      expect(u.affectedRows).toBe(0);
    });
  });

  it('aynı blok + kapı numarası tekrar eklenemez (blok boşsa da)', async () => {
    await expect(
      q(`insert into public.units (building_id, block, door_no) values ($1, 'A', '1')`, [
        w.buildingId,
      ]),
    ).rejects.toThrow(/duplicate key/);
    await q(`insert into public.units (building_id, door_no) values ($1, '77')`, [w.buildingId]);
    await expect(
      q(`insert into public.units (building_id, door_no) values ($1, '77')`, [w.buildingId]),
    ).rejects.toThrow(/duplicate key/);
  });

  it('geçersiz değerler reddedilir (negatif alan/aidat)', async () => {
    await expect(
      q(`insert into public.units (building_id, door_no, area_m2) values ($1, '88', -5)`, [
        w.buildingId,
      ]),
    ).rejects.toThrow(/check constraint/);
    await expect(
      q(
        `insert into public.units (building_id, door_no, monthly_dues_amount) values ($1, '89', -1)`,
        [w.buildingId],
      ),
    ).rejects.toThrow(/check constraint/);
  });

  it('borcu olan daire silinemez (finansal geçmiş korunur)', async () => {
    await asUser(w.db, w.admin.authId, () =>
      q(`select public.generate_dues_period($1, '2026-12-01', '2026-12-31')`, [w.buildingId]),
    );
    await expect(
      asUser(w.db, w.admin.authId, () => q(`delete from public.units where id = $1`, [w.unit1])),
    ).rejects.toThrow(/foreign key/);
  });

  it('pasif daire yeni tahakkuka dahil edilmez', async () => {
    const u = await q<{ id: string }>(
      `insert into public.units (building_id, door_no, is_active) values ($1, '55', false) returning id`,
      [w.buildingId],
    );
    await asUser(w.db, w.admin.authId, () =>
      q(`select public.generate_dues_period($1, '2027-01-01', '2027-01-31')`, [w.buildingId]),
    );
    const c = await q(`select 1 from public.dues_charges where unit_id = $1`, [u.rows[0].id]);
    expect(c.rows).toHaveLength(0);
  });
});

describe('sakin / malik atama', () => {
  it('sakin pasife alınınca erişimini kaybeder, tekrar aktif edilince geri kazanır', async () => {
    const seen = () => asUser(w.db, w.bob.authId, () => q(`select id from public.units`));
    expect((await seen()).rows).toHaveLength(1);
    await asUser(w.db, w.admin.authId, () =>
      q(`update public.unit_residents set is_active = false where profile_id = $1`, [
        w.bob.profileId,
      ]),
    );
    expect((await seen()).rows).toHaveLength(0);
    const charges = await asUser(w.db, w.bob.authId, () => q(`select id from public.dues_charges`));
    expect(charges.rows).toHaveLength(0);
    await asUser(w.db, w.admin.authId, () =>
      q(`update public.unit_residents set is_active = true where profile_id = $1`, [
        w.bob.profileId,
      ]),
    );
    expect((await seen()).rows).toHaveLength(1);
  });

  it('malik olarak atanan kullanıcı, sakin kaydı olmasa da daireyi görür', async () => {
    await asUser(w.db, w.admin.authId, () =>
      q(`update public.units set owner_profile_id = $1 where id = $2`, [
        w.stranger.profileId,
        w.unit2,
      ]),
    );
    const u = await asUser(w.db, w.stranger.authId, () =>
      q<{ id: string }>(`select id from public.units`),
    );
    expect(u.rows.map((r) => r.id)).toEqual([w.unit2]);
    const c = await asUser(w.db, w.stranger.authId, () => q(`select id from public.dues_charges`));
    expect(c.rows.length).toBeGreaterThan(0);
    await q(`update public.units set owner_profile_id = null where id = $1`, [w.unit2]);
    expect(
      (await asUser(w.db, w.stranger.authId, () => q(`select id from public.units`))).rows,
    ).toHaveLength(0);
  });

  it('bir kullanıcı birden fazla daireye bağlanabilir; aynı daireye iki kez bağlanamaz', async () => {
    await asUser(w.db, w.admin.authId, () =>
      q(`insert into public.unit_residents (unit_id, profile_id) values ($1, $2)`, [
        w.unit2,
        w.alice.profileId,
      ]),
    );
    const u = await asUser(w.db, w.alice.authId, () => q(`select id from public.units`));
    expect(u.rows).toHaveLength(2);
    await expect(
      asUser(w.db, w.admin.authId, () =>
        q(`insert into public.unit_residents (unit_id, profile_id) values ($1, $2)`, [
          w.unit2,
          w.alice.profileId,
        ]),
      ),
    ).rejects.toThrow(/duplicate key/);
  });

  it('sakin başka sakini göremez, atamaları değiştiremez', async () => {
    const rows = await asUser(w.db, w.bob.authId, () =>
      q<{ profile_id: string }>(`select profile_id from public.unit_residents`),
    );
    expect(rows.rows.every((r) => r.profile_id === w.bob.profileId)).toBe(true);
    await asUser(w.db, w.bob.authId, async () => {
      const d = await q(`delete from public.unit_residents where profile_id = $1`, [
        w.alice.profileId,
      ]);
      expect(d.affectedRows).toBe(0);
    });
  });
});

describe('kullanıcı rolleri', () => {
  it('yönetici kullanıcıyı teknisyen yapabilir ve pasife alabilir; sakin başkasının rolünü değiştiremez', async () => {
    await asUser(w.db, w.admin.authId, () =>
      q(`update public.profiles set role = 'vendor' where id = $1`, [w.stranger.profileId]),
    );
    const r = await q<{ role: string }>(`select role from public.profiles where id = $1`, [
      w.stranger.profileId,
    ]);
    expect(r.rows[0].role).toBe('vendor');
    await asUser(w.db, w.bob.authId, async () => {
      const u = await q(`update public.profiles set role = 'admin' where id = $1`, [
        w.stranger.profileId,
      ]);
      expect(u.affectedRows).toBe(0);
    });
  });

  it('son aktif yönetici pasife alınamaz veya rolü düşürülemez', async () => {
    await expect(
      asUser(w.db, w.admin.authId, () =>
        q(`update public.profiles set role = 'resident' where id = $1`, [w.admin.profileId]),
      ),
    ).rejects.toThrow(/Son aktif yönetici/);
    await expect(
      asUser(w.db, w.admin.authId, () =>
        q(`update public.profiles set is_active = false where id = $1`, [w.admin.profileId]),
      ),
    ).rejects.toThrow(/Son aktif yönetici/);
  });

  it('başka bir aktif yönetici varsa rol düşürülebilir', async () => {
    await q(`update public.profiles set role = 'admin' where id = $1`, [w.bob.profileId]);
    await asUser(w.db, w.admin.authId, () =>
      q(`update public.profiles set role = 'resident' where id = $1`, [w.admin.profileId]),
    );
    const r = await q<{ role: string }>(`select role from public.profiles where id = $1`, [
      w.admin.profileId,
    ]);
    expect(r.rows[0].role).toBe('resident');
  });
});

describe('apartman bilgileri', () => {
  it('yönetici günceller; IBAN biçimi ve faiz oranı kısıtları çalışır; sakin güncelleyemez', async () => {
    await expect(
      q(`update public.buildings set iban = 'TR12' where id = $1`, [w.buildingId]),
    ).rejects.toThrow(/check constraint/);
    await expect(
      q(`update public.buildings set late_fee_rate = 150 where id = $1`, [w.buildingId]),
    ).rejects.toThrow(/check constraint/);
    await q(`update public.profiles set role = 'admin' where id = $1`, [w.admin.profileId]);
    await asUser(w.db, w.admin.authId, () =>
      q(`update public.buildings set name = 'Yeni Ad', default_monthly_dues = 1750 where id = $1`, [
        w.buildingId,
      ]),
    );
    await asUser(w.db, w.alice.authId, async () => {
      const u = await q(`update public.buildings set name = 'Hack' where id = $1`, [w.buildingId]);
      expect(u.affectedRows).toBe(0);
    });
    await expect(
      asUser(w.db, w.admin.authId, () =>
        q(`insert into public.buildings (name) values ('İkinci')`),
      ),
    ).rejects.toThrow(/duplicate key/);
  });
});
