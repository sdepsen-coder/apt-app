import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';

const MIGRATIONS_DIR = join(__dirname, '../../supabase/migrations');

/** Supabase'in `auth`, `storage` şemalarının ve rollerinin test amaçlı minimal taklidi. */
const SUPABASE_STUBS = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;

  create schema auth;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text,
    raw_user_meta_data jsonb not null default '{}'::jsonb
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;

  create schema storage;
  create table storage.buckets (
    id text primary key, name text, public boolean,
    file_size_limit bigint, allowed_mime_types text[]
  );
  create table storage.objects (
    id uuid primary key default gen_random_uuid(),
    bucket_id text references storage.buckets (id),
    name text not null,
    owner uuid
  );
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as $$
    select string_to_array(regexp_replace(name, '/[^/]*$', ''), '/')
  $$;

  grant usage on schema public, auth, storage to anon, authenticated, service_role;
  grant all on all tables in schema storage to authenticated, service_role;
  grant execute on function auth.uid(), storage.foldername(text) to anon, authenticated, service_role;
  -- Supabase, public şemadaki yeni nesnelere varsayılan olarak bu yetkileri verir
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`;

export type TestDb = PGlite;

export async function createDb(): Promise<TestDb> {
  const db = new PGlite();
  await db.exec(SUPABASE_STUBS);
  const files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  for (const f of files) {
    await db.exec(readFileSync(join(MIGRATIONS_DIR, f), 'utf8'));
  }
  return db;
}

export async function createAuthUser(
  db: TestDb,
  email: string,
  meta: Record<string, unknown> = {},
): Promise<{ authId: string; profileId: string }> {
  const r = await db.query<{ id: string }>(
    `insert into auth.users (email, raw_user_meta_data) values ($1, $2::jsonb) returning id`,
    [email, JSON.stringify(meta)],
  );
  const authId = r.rows[0].id;
  const p = await db.query<{ id: string }>(
    `select id from public.profiles where auth_user_id = $1`,
    [authId],
  );
  return { authId, profileId: p.rows[0].id };
}

/** Verilen auth kullanıcısı olarak (RLS uygulanarak) çalıştırır. */
export async function asUser<T>(
  db: TestDb,
  authId: string | null,
  fn: () => Promise<T>,
): Promise<T> {
  await db.exec(`set role ${authId ? 'authenticated' : 'anon'}`);
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [authId ?? '']);
  try {
    return await fn();
  } finally {
    await db.exec(`reset role`);
    await db.query(`select set_config('request.jwt.claim.sub', '', false)`);
  }
}
