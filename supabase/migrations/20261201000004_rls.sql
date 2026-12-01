-- Apartman Yönetimi — 04: Row Level Security
-- Kural: istemcide yetki kontrolü yok. Her tablo RLS açık; policy yazılmayan işlem YASAK.
--  * admin     : apartmandaki tüm verileri okur/yazar
--  * resident  : yalnızca kendi dairesiyle ilişkili veriyi görür
--  * vendor    : yalnızca kendisine atanan arızaları görür
-- Yazma işlemlerinin çoğu (ödeme onayı, arıza durumu, tahakkuk) RPC üzerinden yapılır
-- ve bu tablolarda doğrudan UPDATE policy'si bilinçli olarak YOKTUR.

alter table public.profiles             enable row level security;
alter table public.buildings            enable row level security;
alter table public.units                enable row level security;
alter table public.unit_residents       enable row level security;
alter table public.dues_periods         enable row level security;
alter table public.dues_charges         enable row level security;
alter table public.payments             enable row level security;
alter table public.expenses             enable row level security;
alter table public.incomes              enable row level security;
alter table public.maintenance_requests enable row level security;
alter table public.maintenance_updates  enable row level security;
alter table public.announcements        enable row level security;
alter table public.notifications        enable row level security;
alter table public.push_tokens          enable row level security;

-- ---------------------------------------------------------------------------
-- profiles (INSERT yok: profil yalnızca auth trigger'ı ile oluşur)
-- ---------------------------------------------------------------------------
create policy profiles_select_own on public.profiles
  for select to authenticated using (auth_user_id = auth.uid());

create policy profiles_select_admin on public.profiles
  for select to authenticated using (public.is_admin());

-- Sakin ↔ atanan teknisyen birbirinin adını/telefonunu görebilir
create policy profiles_select_related on public.profiles
  for select to authenticated using (
    exists (
      select 1 from public.maintenance_requests r
       where (r.assigned_to = profiles.id and r.created_by = public.current_profile_id())
          or (r.created_by = profiles.id and r.assigned_to = public.current_profile_id())
    )
  );

-- Kendi profilini günceller; rol/aktiflik kolonlarını protect_profile_columns trigger'ı korur
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (auth_user_id = auth.uid()) with check (auth_user_id = auth.uid());

create policy profiles_update_admin on public.profiles
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- buildings / units / unit_residents
-- ---------------------------------------------------------------------------
create policy buildings_select_member on public.buildings
  for select to authenticated using (public.is_building_member());
create policy buildings_admin_write on public.buildings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy units_select_member on public.units
  for select to authenticated using (public.is_unit_member(id));
create policy units_select_vendor on public.units
  for select to authenticated using (
    exists (select 1 from public.maintenance_requests r
             where r.unit_id = units.id and r.assigned_to = public.current_profile_id())
  );
create policy units_admin_write on public.units
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy unit_residents_select_own on public.unit_residents
  for select to authenticated using (profile_id = public.current_profile_id());
create policy unit_residents_admin_write on public.unit_residents
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Aidat
-- ---------------------------------------------------------------------------
create policy dues_periods_select_resident on public.dues_periods
  for select to authenticated using (exists (select 1 from public.my_unit_ids()));
create policy dues_periods_admin_write on public.dues_periods
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy dues_charges_select_member on public.dues_charges
  for select to authenticated using (public.is_unit_member(unit_id));
create policy dues_charges_admin_write on public.dues_charges
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Ödemeler: UPDATE/DELETE policy'si yok => onay/red yalnızca review_payment() ile
-- ---------------------------------------------------------------------------
create policy payments_select_member on public.payments
  for select to authenticated using (public.is_unit_member(unit_id));
create policy payments_select_admin on public.payments
  for select to authenticated using (public.is_admin());

create policy payments_insert_resident on public.payments
  for insert to authenticated with check (
    public.is_unit_member(unit_id)
    and status = 'pending'
    and reviewed_by is null and reviewed_at is null and review_note is null
    and receipt_no is null and receipt_url is null
    and (reported_by is null or reported_by = public.current_profile_id())
  );

-- ---------------------------------------------------------------------------
-- Gider / gelir: yalnızca yönetici
-- ---------------------------------------------------------------------------
create policy expenses_admin_all on public.expenses
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy incomes_admin_all on public.incomes
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Arıza talepleri (durum/atama değişiklikleri yalnızca RPC ile)
-- ---------------------------------------------------------------------------
create policy maintenance_select_admin on public.maintenance_requests
  for select to authenticated using (public.is_admin());
create policy maintenance_select_resident on public.maintenance_requests
  for select to authenticated using (
    created_by = public.current_profile_id()
    or (unit_id is not null and public.is_unit_member(unit_id))
  );
create policy maintenance_select_vendor on public.maintenance_requests
  for select to authenticated using (assigned_to = public.current_profile_id());

create policy maintenance_insert_resident on public.maintenance_requests
  for insert to authenticated with check (
    exists (select 1 from public.my_unit_ids())
    and created_by = public.current_profile_id()
    and status = 'open' and assigned_to is null and completed_at is null
    and (unit_id is null or public.is_unit_member(unit_id))
  );
create policy maintenance_insert_admin on public.maintenance_requests
  for insert to authenticated with check (public.is_admin());
create policy maintenance_delete_admin on public.maintenance_requests
  for delete to authenticated using (public.is_admin());

-- Yorumlar: talebi görebilen herkes yorum ekleyebilir; durum değiştiren kayıtlar yalnızca RPC ile
create policy maintenance_updates_select on public.maintenance_updates
  for select to authenticated using (
    exists (select 1 from public.maintenance_requests r where r.id = maintenance_request_id)
  );
create policy maintenance_updates_insert_comment on public.maintenance_updates
  for insert to authenticated with check (
    user_id = public.current_profile_id()
    and status is null
    and exists (select 1 from public.maintenance_requests r where r.id = maintenance_request_id)
  );

-- ---------------------------------------------------------------------------
-- Duyurular
-- ---------------------------------------------------------------------------
create policy announcements_select_resident on public.announcements
  for select to authenticated using (
    published_at <= now() and exists (select 1 from public.my_unit_ids())
  );
create policy announcements_admin_all on public.announcements
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Bildirimler: INSERT policy yok (yalnızca sunucu fonksiyonları ekler)
-- ---------------------------------------------------------------------------
create policy notifications_select_own on public.notifications
  for select to authenticated using (user_id = public.current_profile_id());
create policy notifications_update_own on public.notifications
  for update to authenticated
  using (user_id = public.current_profile_id()) with check (user_id = public.current_profile_id());
create policy notifications_delete_own on public.notifications
  for delete to authenticated using (user_id = public.current_profile_id());

-- Yalnızca "okundu" bilgisi değiştirilebilir
revoke update on public.notifications from authenticated;
grant update (is_read) on public.notifications to authenticated;

create policy push_tokens_own on public.push_tokens
  for all to authenticated
  using (profile_id = public.current_profile_id())
  with check (profile_id = public.current_profile_id());
