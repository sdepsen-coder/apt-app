-- Apartman Yönetimi — 02: tablolar, kısıtlar, index'ler

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id           uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null unique references auth.users (id) on delete cascade,
  full_name    text not null default '' check (char_length(full_name) <= 120),
  email        text,
  phone        text check (phone is null or phone ~ '^\+?[0-9 ()-]{7,20}$'),
  role         public.user_role not null default 'resident',
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index profiles_role_idx on public.profiles (role) where is_active;

-- ---------------------------------------------------------------------------
-- buildings (MVP: tek apartman)
-- ---------------------------------------------------------------------------
create table public.buildings (
  id                   uuid primary key default gen_random_uuid(),
  name                 text not null check (char_length(name) between 1 and 120),
  address              text,
  iban                 text check (iban is null or iban ~ '^TR[0-9]{24}$'),
  manager_user_id      uuid references public.profiles (id) on delete set null,
  default_monthly_dues numeric(12, 2) not null default 0 check (default_monthly_dues >= 0),
  late_fee_enabled     boolean not null default false,
  -- Gecikme faizi: gecikilen her başlamış ay için borç tutarının yüzdesi.
  late_fee_rate        numeric(5, 2) not null default 0 check (late_fee_rate between 0 and 100),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
-- MVP'de tek apartman: ikinci satır eklenemez.
-- TODO: çok apartmanlı yapıya geçerken bu index kaldırılacak.
create unique index buildings_single_row_idx on public.buildings ((true));

-- ---------------------------------------------------------------------------
-- units
-- ---------------------------------------------------------------------------
create table public.units (
  id                   uuid primary key default gen_random_uuid(),
  building_id          uuid not null references public.buildings (id) on delete cascade,
  block                text,
  floor                integer,
  door_no              text not null check (char_length(door_no) between 1 and 20),
  unit_type            text,                      -- örn. "2+1"
  owner_profile_id     uuid references public.profiles (id) on delete set null,
  area_m2              numeric(8, 2) check (area_m2 is null or area_m2 > 0),   -- ileride m² bazlı dağıtım
  resident_count       integer check (resident_count is null or resident_count >= 0), -- ileride kişi bazlı dağıtım
  monthly_dues_amount  numeric(12, 2) check (monthly_dues_amount is null or monthly_dues_amount >= 0), -- null => apartman varsayılanı
  is_active            boolean not null default true,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create unique index units_building_block_door_uidx on public.units (building_id, coalesce(block, ''), door_no);
create index units_owner_idx on public.units (owner_profile_id);

-- ---------------------------------------------------------------------------
-- unit_residents
-- ---------------------------------------------------------------------------
create table public.unit_residents (
  id           uuid primary key default gen_random_uuid(),
  unit_id      uuid not null references public.units (id) on delete cascade,
  profile_id   uuid not null references public.profiles (id) on delete cascade,
  relationship public.resident_relationship not null default 'tenant',
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (unit_id, profile_id)
);
create index unit_residents_profile_idx on public.unit_residents (profile_id) where is_active;

-- ---------------------------------------------------------------------------
-- dues_periods / dues_charges
-- ---------------------------------------------------------------------------
create table public.dues_periods (
  id          uuid primary key default gen_random_uuid(),
  building_id uuid not null references public.buildings (id) on delete cascade,
  period      date not null check (extract(day from period) = 1),   -- ayın ilk günü
  due_date    date not null,
  status      public.period_status not null default 'open',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (building_id, period)
);

create table public.dues_charges (
  id               uuid primary key default gen_random_uuid(),
  dues_period_id   uuid references public.dues_periods (id) on delete cascade, -- ek borçlarda null olabilir
  unit_id          uuid not null references public.units (id) on delete cascade,
  expense_id       uuid,                                                        -- FK aşağıda (expenses sonra oluşuyor)
  charge_type      public.charge_type not null default 'dues',
  amount           numeric(12, 2) not null check (amount > 0),
  paid_amount      numeric(12, 2) not null default 0 check (paid_amount >= 0),
  late_fee_charged numeric(12, 2) not null default 0 check (late_fee_charged >= 0), -- tam ödenince dondurulan faiz
  description      text,
  due_date         date not null,
  status           public.charge_status not null default 'pending',
  created_by       uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create unique index dues_charges_period_unit_uidx
  on public.dues_charges (dues_period_id, unit_id) where charge_type = 'dues';
create index dues_charges_unit_idx on public.dues_charges (unit_id, due_date desc);
create index dues_charges_status_idx on public.dues_charges (status, due_date);

-- ---------------------------------------------------------------------------
-- payments
-- ---------------------------------------------------------------------------
create sequence public.receipt_seq;

create table public.payments (
  id              uuid primary key default gen_random_uuid(),
  unit_id         uuid not null references public.units (id) on delete cascade,
  dues_charge_id  uuid not null references public.dues_charges (id) on delete restrict,
  amount          numeric(12, 2) not null check (amount > 0),
  payment_date    date not null,
  method          public.payment_method not null default 'bank_transfer',
  description     text check (description is null or char_length(description) <= 500),
  proof_url       text,                       -- Storage yolu (bucket: payment-proofs)
  status          public.payment_status not null default 'pending',
  reported_by     uuid references public.profiles (id) on delete set null,
  reviewed_by     uuid references public.profiles (id) on delete set null,
  reviewed_at     timestamptz,
  review_note     text,
  receipt_no      text unique,
  receipt_url     text,                       -- Storage yolu (bucket: payment-receipts)
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  -- Reddedilen ödemede gerekçe zorunlu
  constraint payments_reject_needs_note check (status <> 'rejected' or coalesce(btrim(review_note), '') <> '')
);
create index payments_unit_idx on public.payments (unit_id, payment_date desc);
create index payments_charge_idx on public.payments (dues_charge_id);
create index payments_status_idx on public.payments (status) where status = 'pending';

-- ---------------------------------------------------------------------------
-- expenses / incomes
-- ---------------------------------------------------------------------------
create table public.expenses (
  id                   uuid primary key default gen_random_uuid(),
  building_id          uuid not null references public.buildings (id) on delete cascade,
  category             public.expense_category not null,
  amount               numeric(12, 2) not null check (amount > 0),
  expense_date         date not null,
  description          text,
  receipt_url          text,                  -- Storage yolu (bucket: expense-receipts)
  distribution_method  public.distribution_method not null default 'equal',
  distributed_at       timestamptz,           -- dairelere dağıtıldıysa dolu
  created_by           uuid references public.profiles (id) on delete set null,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index expenses_date_idx on public.expenses (building_id, expense_date desc);

alter table public.dues_charges
  add constraint dues_charges_expense_fk foreign key (expense_id) references public.expenses (id) on delete set null;

create table public.incomes (
  id                  uuid primary key default gen_random_uuid(),
  building_id         uuid not null references public.buildings (id) on delete cascade,
  category            public.income_category not null,
  amount              numeric(12, 2) not null check (amount > 0),
  income_date         date not null,
  description         text,
  related_payment_id  uuid unique references public.payments (id) on delete set null,
  created_by          uuid references public.profiles (id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index incomes_date_idx on public.incomes (building_id, income_date desc);

-- ---------------------------------------------------------------------------
-- maintenance_requests / maintenance_updates
-- ---------------------------------------------------------------------------
create table public.maintenance_requests (
  id           uuid primary key default gen_random_uuid(),
  building_id  uuid not null references public.buildings (id) on delete cascade,
  unit_id      uuid references public.units (id) on delete set null,   -- ortak alan arızalarında null
  created_by   uuid not null references public.profiles (id) on delete cascade,
  title        text not null check (char_length(title) between 3 and 120),
  description  text not null default '' check (char_length(description) <= 2000),
  category     public.maintenance_category not null default 'other',
  priority     public.maintenance_priority not null default 'normal',
  status       public.maintenance_status not null default 'open',
  assigned_to  uuid references public.profiles (id) on delete set null,
  photo_url    text,                    -- Storage yolu (bucket: maintenance-photos)
  completed_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index maintenance_requests_status_idx on public.maintenance_requests (status, created_at desc);
create index maintenance_requests_creator_idx on public.maintenance_requests (created_by);
create index maintenance_requests_assignee_idx on public.maintenance_requests (assigned_to) where assigned_to is not null;
create index maintenance_requests_unit_idx on public.maintenance_requests (unit_id);

create table public.maintenance_updates (
  id                      uuid primary key default gen_random_uuid(),
  maintenance_request_id  uuid not null references public.maintenance_requests (id) on delete cascade,
  user_id                 uuid not null references public.profiles (id) on delete cascade,
  message                 text check (message is null or char_length(message) <= 2000),
  photo_url               text,
  status                  public.maintenance_status,   -- null => yalnızca yorum
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  constraint maintenance_updates_not_empty check (message is not null or photo_url is not null or status is not null)
);
create index maintenance_updates_request_idx on public.maintenance_updates (maintenance_request_id, created_at);

-- ---------------------------------------------------------------------------
-- announcements
-- ---------------------------------------------------------------------------
create table public.announcements (
  id           uuid primary key default gen_random_uuid(),
  building_id  uuid not null references public.buildings (id) on delete cascade,
  title        text not null check (char_length(title) between 3 and 140),
  body         text not null check (char_length(body) <= 5000),
  importance   public.announcement_importance not null default 'normal',
  published_at timestamptz not null default now(),
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index announcements_published_idx on public.announcements (building_id, published_at desc);

-- ---------------------------------------------------------------------------
-- notifications / push_tokens
-- ---------------------------------------------------------------------------
create table public.notifications (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  title         text not null,
  body          text,
  type          public.notification_type not null default 'system',
  related_table text,
  related_id    uuid,
  is_read       boolean not null default false,
  send_push     boolean not null default true,   -- push gönderimi: Edge Function (bkz. supabase/functions/send-push)
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where not is_read;

create table public.push_tokens (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  token      text not null unique,
  platform   text not null check (platform in ('ios', 'android', 'web')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index push_tokens_profile_idx on public.push_tokens (profile_id);
