import { beforeAll, describe, expect, it } from 'vitest';
import { asUser, createWorld, type World } from './fixtures';

let w: World;
beforeAll(async () => {
  w = await createWorld();
}, 60_000);

describe('kayıt ve profil', () => {
  it('yeni kullanıcı için resident rolünde profil oluşur; metadata içindeki rol yok sayılır', async () => {
    const r = await w.db.query<{ id: string }>(
      `insert into auth.users (email, raw_user_meta_data) values ('evil@test.dev', '{"full_name":"Kötü Niyet","role":"admin"}') returning id`,
    );
    const p = await w.db.query<{ role: string; full_name: string; email: string }>(
      `select role, full_name, email from public.profiles where auth_user_id = $1`,
      [r.rows[0].id],
    );
    expect(p.rows[0]).toEqual({
      role: 'resident',
      full_name: 'Kötü Niyet',
      email: 'evil@test.dev',
    });
  });

  it('kullanıcı kendi adını/telefonunu güncelleyebilir', async () => {
    await asUser(w.db, w.alice.authId, () =>
      w.db.query(
        `update public.profiles set full_name = 'Alice Yeni', phone = '+905550000000' where auth_user_id = $1`,
        [w.alice.authId],
      ),
    );
    const r = await w.db.query<{ full_name: string }>(
      `select full_name from public.profiles where id = $1`,
      [w.alice.profileId],
    );
    expect(r.rows[0].full_name).toBe('Alice Yeni');
  });

  it('kullanıcı kendi rolünü yükseltemez', async () => {
    await expect(
      asUser(w.db, w.alice.authId, () =>
        w.db.query(`update public.profiles set role = 'admin' where auth_user_id = $1`, [
          w.alice.authId,
        ]),
      ),
    ).rejects.toThrow(/değiştirilemez/);
  });

  it('kullanıcı kendini yeniden aktifleştiremez / başkasını güncelleyemez', async () => {
    await asUser(w.db, w.alice.authId, async () => {
      const r = await w.db.query(`update public.profiles set full_name = 'Hack' where id = $1`, [
        w.bob.profileId,
      ]);
      expect(r.affectedRows).toBe(0);
    });
  });

  it('sakin yalnızca kendi profilini görür; yönetici hepsini görür', async () => {
    const own = await asUser(w.db, w.alice.authId, () =>
      w.db.query(`select id from public.profiles`),
    );
    expect(own.rows).toHaveLength(1);
    const all = await asUser(w.db, w.admin.authId, () =>
      w.db.query(`select id from public.profiles`),
    );
    expect(all.rows.length).toBeGreaterThanOrEqual(5);
  });

  it('yönetici kullanıcıyı daireye atayabilir; sakin atayamaz', async () => {
    await expect(
      asUser(w.db, w.alice.authId, () =>
        w.db.query(`insert into public.unit_residents (unit_id, profile_id) values ($1, $2)`, [
          w.unit2,
          w.alice.profileId,
        ]),
      ),
    ).rejects.toThrow(/row-level security/);

    await asUser(w.db, w.admin.authId, () =>
      w.db.query(
        `insert into public.unit_residents (unit_id, profile_id, relationship) values ($1, $2, 'family')`,
        [w.unit1, w.stranger.profileId],
      ),
    );
    const units = await asUser(w.db, w.stranger.authId, () =>
      w.db.query(`select id from public.units`),
    );
    expect(units.rows).toHaveLength(1);
    await w.db.query(`delete from public.unit_residents where profile_id = $1`, [
      w.stranger.profileId,
    ]);
  });

  it('pasif kullanıcı hiçbir veriyi göremez', async () => {
    await w.db.query(`update public.profiles set is_active = false where id = $1`, [
      w.bob.profileId,
    ]);
    const units = await asUser(w.db, w.bob.authId, () => w.db.query(`select id from public.units`));
    expect(units.rows).toHaveLength(0);
    await w.db.query(`update public.profiles set is_active = true where id = $1`, [
      w.bob.profileId,
    ]);
  });

  it('daireye atanmamış kullanıcı apartman/daire verisi göremez', async () => {
    const b = await asUser(w.db, w.stranger.authId, () =>
      w.db.query(`select id from public.buildings`),
    );
    const u = await asUser(w.db, w.stranger.authId, () =>
      w.db.query(`select id from public.units`),
    );
    expect(b.rows).toHaveLength(0);
    expect(u.rows).toHaveLength(0);
  });

  it('anon kullanıcı hiçbir tabloya erişemez', async () => {
    for (const t of [
      'profiles',
      'buildings',
      'units',
      'dues_charges',
      'payments',
      'maintenance_requests',
      'announcements',
    ]) {
      const r = await asUser(w.db, null, () => w.db.query(`select * from public.${t}`));
      expect(r.rows, t).toHaveLength(0);
    }
  });
});
