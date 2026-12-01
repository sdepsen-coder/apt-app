import { asUser, createAuthUser, createDb, type TestDb } from './harness';

export interface World {
  db: TestDb;
  buildingId: string;
  admin: { authId: string; profileId: string };
  alice: { authId: string; profileId: string }; // 1 numaralı dairenin sakini
  bob: { authId: string; profileId: string }; // 2 numaralı dairenin sakini
  vendor: { authId: string; profileId: string };
  stranger: { authId: string; profileId: string }; // henüz daireye atanmamış
  unit1: string;
  unit2: string;
}

/** Tek apartman, iki daire, yönetici, teknisyen ve atanmamış kullanıcı içeren test dünyası. */
export async function createWorld(): Promise<World> {
  const db = await createDb();

  const admin = await createAuthUser(db, 'admin@test.dev', { full_name: 'Yönetici' });
  const alice = await createAuthUser(db, 'alice@test.dev', {
    full_name: 'Alice Sakin',
    phone: '+905551112233',
  });
  const bob = await createAuthUser(db, 'bob@test.dev', { full_name: 'Bob Sakin' });
  const vendor = await createAuthUser(db, 'vendor@test.dev', { full_name: 'Usta Teknisyen' });
  const stranger = await createAuthUser(db, 'stranger@test.dev', { full_name: 'Atanmamış' });

  // auth.uid() null => SQL editor / service role gibi davranır (rol bootstrap'i buradan yapılır)
  await db.query(`update public.profiles set role = 'admin' where id = $1`, [admin.profileId]);
  await db.query(`update public.profiles set role = 'vendor' where id = $1`, [vendor.profileId]);

  const b = await db.query<{ id: string }>(
    `insert into public.buildings (name, iban, default_monthly_dues) values ('Test Apartmanı', 'TR330006100519786457841326', 1000) returning id`,
  );
  const buildingId = b.rows[0].id;

  const u1 = await db.query<{ id: string }>(
    `insert into public.units (building_id, block, floor, door_no, unit_type) values ($1, 'A', 1, '1', '2+1') returning id`,
    [buildingId],
  );
  const u2 = await db.query<{ id: string }>(
    `insert into public.units (building_id, block, floor, door_no, unit_type) values ($1, 'A', 1, '2', '3+1') returning id`,
    [buildingId],
  );
  await db.query(
    `insert into public.unit_residents (unit_id, profile_id, relationship) values ($1, $2, 'owner')`,
    [u1.rows[0].id, alice.profileId],
  );
  await db.query(
    `insert into public.unit_residents (unit_id, profile_id, relationship) values ($1, $2, 'tenant')`,
    [u2.rows[0].id, bob.profileId],
  );

  return {
    db,
    buildingId,
    admin,
    alice,
    bob,
    vendor,
    stranger,
    unit1: u1.rows[0].id,
    unit2: u2.rows[0].id,
  };
}

export { asUser };
