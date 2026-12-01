-- Apartman Yönetimi — 03: yardımcı fonksiyonlar, trigger'lar, RPC'ler, view
-- Tüm iş kuralları (ödeme onayı, durum geçişleri, dağıtım) burada, veritabanında uygulanır;
-- istemci yalnızca bu RPC'leri çağırır. Yetki kontrolü istemcide yapılmaz.

-- ===========================================================================
-- Kimlik / rol yardımcıları (RLS policy'lerinde kullanılır)
-- ===========================================================================
create function public.current_profile_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.profiles where auth_user_id = auth.uid() and is_active limit 1
$$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where auth_user_id = auth.uid() and is_active and role = 'admin'
  )
$$;

create function public.is_vendor() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where auth_user_id = auth.uid() and is_active and role = 'vendor'
  )
$$;

-- Kullanıcının malik veya aktif sakin olduğu daireler
create function public.my_unit_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select ur.unit_id from public.unit_residents ur
   where ur.profile_id = public.current_profile_id() and ur.is_active
  union
  select u.id from public.units u
   where u.owner_profile_id = public.current_profile_id()
$$;

create function public.is_unit_member(p_unit_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p_unit_id in (select public.my_unit_ids())
$$;

-- Yönetici, teknisyen veya en az bir daireyle ilişkili sakin
create function public.is_building_member() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin()
      or public.is_vendor()
      or exists (select 1 from public.my_unit_ids())
$$;

-- ===========================================================================
-- Genel trigger'lar
-- ===========================================================================
create function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare t text;
begin
  for t in
    select table_name from information_schema.columns
     where table_schema = 'public' and column_name = 'updated_at'
       and table_name in (select table_name from information_schema.tables
                           where table_schema = 'public' and table_type = 'BASE TABLE')
  loop
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- Yeni auth kullanıcısı => profil (rol HER ZAMAN resident; metadata'daki rol yok sayılır)
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (auth_user_id, full_name, email, phone)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''), ''),
    new.email,
    nullif(btrim(new.raw_user_meta_data ->> 'phone'), '')
  )
  on conflict (auth_user_id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Kullanıcı kendi rolünü / aktiflik durumunu / auth bağını değiştiremez.
-- auth.uid() null ise (SQL editor, service role) kısıt uygulanmaz => ilk admin buradan atanır.
create function public.protect_profile_columns() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role
       or new.is_active is distinct from old.is_active
       or new.auth_user_id is distinct from old.auth_user_id
       or new.email is distinct from old.email then
      raise exception 'Rol, e-posta veya aktiflik durumu değiştirilemez' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger protect_profile_columns
  before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- ===========================================================================
-- Bildirim yardımcıları (yalnızca diğer fonksiyonlar çağırır; istemciye kapalı)
-- ===========================================================================
create function public.notify(
  p_profile_id uuid, p_title text, p_body text, p_type public.notification_type,
  p_table text default null, p_id uuid default null, p_push boolean default true
) returns void
language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, title, body, type, related_table, related_id, send_push)
  values (p_profile_id, p_title, p_body, p_type, p_table, p_id, p_push)
$$;

create function public.notify_admins(
  p_title text, p_body text, p_type public.notification_type,
  p_table text default null, p_id uuid default null, p_except uuid default null
) returns void
language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, title, body, type, related_table, related_id)
  select id, p_title, p_body, p_type, p_table, p_id
    from public.profiles
   where role = 'admin' and is_active and id is distinct from p_except
$$;

create function public.notify_unit(
  p_unit_id uuid, p_title text, p_body text, p_type public.notification_type,
  p_table text default null, p_id uuid default null
) returns void
language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, title, body, type, related_table, related_id)
  select distinct pid, p_title, p_body, p_type, p_table, p_id
    from (
      select ur.profile_id as pid from public.unit_residents ur
       where ur.unit_id = p_unit_id and ur.is_active
      union
      select u.owner_profile_id from public.units u
       where u.id = p_unit_id and u.owner_profile_id is not null
    ) r
    join public.profiles p on p.id = r.pid and p.is_active
$$;

-- ===========================================================================
-- Aidat / gecikme faizi
-- ===========================================================================
-- Basit gecikme faizi: gecikilen her başlamış ay için `amount * oran%`. Kapalıysa 0.
-- TODO: bileşik faiz / günlük faiz ihtiyacı olursa burada genişletilir.
create function public.calc_late_fee(
  p_amount numeric, p_due_date date, p_enabled boolean, p_rate numeric
) returns numeric
language sql stable as $$
  select case
    when p_enabled and p_rate > 0 and p_due_date < current_date
      then round(p_amount * p_rate / 100 * (((current_date - p_due_date) + 29) / 30), 2)
    else 0
  end
$$;

-- Bir borcun güncel kalan tutarı (faiz dahil)
create function public.charge_remaining(p_charge_id uuid) returns numeric
language sql stable security definer set search_path = public as $$
  select greatest(
    c.amount
      + public.calc_late_fee(c.amount, c.due_date, b.late_fee_enabled, b.late_fee_rate)
      - c.paid_amount, 0)
    from public.dues_charges c
    join public.units u on u.id = c.unit_id
    join public.buildings b on b.id = u.building_id
   where c.id = p_charge_id
$$;

-- Borçlar + hesaplanan faiz / kalan / görünen durum ("Gecikti" burada türetilir)
create view public.v_dues_charges with (security_invoker = true) as
select s.*,
       s.amount + s.late_fee                                   as total_due,
       greatest(s.amount + s.late_fee - s.paid_amount, 0)      as remaining_amount,
       case
         when s.status in ('approved', 'payment_reported') then s.status
         when s.due_date < current_date                       then 'overdue'::public.charge_status
         else s.status
       end                                                     as display_status
  from (
    select c.*,
           case when c.status = 'approved' then c.late_fee_charged
                else public.calc_late_fee(c.amount, c.due_date, b.late_fee_enabled, b.late_fee_rate)
           end as late_fee
      from public.dues_charges c
      join public.units u on u.id = c.unit_id
      join public.buildings b on b.id = u.building_id
  ) s;

-- Aylık aidat tahakkuku: apartmandaki her aktif daire için bir borç üretir
create function public.generate_dues_period(p_building_id uuid, p_period date, p_due_date date)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_period_id uuid;
  v_period date := date_trunc('month', p_period)::date;
  v_default numeric;
begin
  if not public.is_admin() then
    raise exception 'Bu işlem için yetkiniz yok' using errcode = '42501';
  end if;
  if p_due_date < v_period then
    raise exception 'Son ödeme tarihi dönem başından önce olamaz';
  end if;

  select default_monthly_dues into v_default from public.buildings where id = p_building_id;
  if not found then raise exception 'Apartman bulunamadı'; end if;

  insert into public.dues_periods (building_id, period, due_date, status)
  values (p_building_id, v_period, p_due_date, 'open')
  returning id into v_period_id;

  insert into public.dues_charges (dues_period_id, unit_id, charge_type, amount, description, due_date, created_by)
  select v_period_id, u.id, 'dues', coalesce(u.monthly_dues_amount, v_default),
         to_char(v_period, 'MM.YYYY') || ' aidatı', p_due_date, public.current_profile_id()
    from public.units u
   where u.building_id = p_building_id and u.is_active
     and coalesce(u.monthly_dues_amount, v_default) > 0;

  perform public.notify_unit(c.unit_id, 'Yeni aidat tahakkuk etti',
            to_char(v_period, 'MM.YYYY') || ' dönemi aidatınız oluşturuldu.',
            'dues', 'dues_charges', c.id)
     from public.dues_charges c where c.dues_period_id = v_period_id;

  return v_period_id;
exception
  when unique_violation then
    raise exception 'Bu dönem için aidat zaten tanımlanmış';
end;
$$;

-- Gideri dairelere dağıtır (ilk sürüm: eşit dağıtım)
create function public.distribute_expense(
  p_expense_id uuid, p_due_date date, p_method public.distribution_method default 'equal'
) returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_exp public.expenses;
  v_n integer;
  v_share numeric;
  v_remainder numeric;
  v_count integer;
begin
  if not public.is_admin() then
    raise exception 'Bu işlem için yetkiniz yok' using errcode = '42501';
  end if;
  -- TODO: 'area' (units.area_m2), 'occupants' (units.resident_count), 'meter' stratejileri
  if p_method <> 'equal' then
    raise exception 'Bu dağıtım yöntemi henüz desteklenmiyor';
  end if;

  select * into v_exp from public.expenses where id = p_expense_id for update;
  if not found then raise exception 'Gider bulunamadı'; end if;
  if v_exp.distributed_at is not null then raise exception 'Bu gider zaten dağıtılmış'; end if;

  select count(*) into v_n from public.units where building_id = v_exp.building_id and is_active;
  if v_n = 0 then raise exception 'Dağıtım için aktif daire yok'; end if;

  v_share := trunc(v_exp.amount / v_n, 2);
  v_remainder := v_exp.amount - v_share * v_n;       -- kuruş farkı ilk daireye eklenir

  insert into public.dues_charges (unit_id, expense_id, charge_type, amount, description, due_date, created_by)
  select u.id, v_exp.id, 'extra',
         v_share + case when u.rn = 1 then v_remainder else 0 end,
         'Gider payı: ' || coalesce(nullif(v_exp.description, ''), v_exp.category::text),
         p_due_date, public.current_profile_id()
    from (select id, row_number() over (order by block nulls first, door_no, id) rn
            from public.units where building_id = v_exp.building_id and is_active) u
   where v_share + case when u.rn = 1 then v_remainder else 0 end > 0;
  get diagnostics v_count = row_count;

  update public.expenses
     set distributed_at = now(), distribution_method = p_method
   where id = v_exp.id;

  perform public.notify_unit(c.unit_id, 'Yeni borç eklendi', c.description, 'dues', 'dues_charges', c.id)
     from public.dues_charges c where c.expense_id = v_exp.id;

  return v_count;
end;
$$;

-- ===========================================================================
-- Ödeme bildirimi
-- ===========================================================================
create function public.payments_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_charge public.dues_charges;
begin
  select * into v_charge from public.dues_charges where id = new.dues_charge_id;
  if not found then raise exception 'Borç kaydı bulunamadı'; end if;
  if v_charge.unit_id <> new.unit_id then
    raise exception 'Ödeme, borcun ait olduğu daire ile eşleşmiyor';
  end if;
  if v_charge.status = 'approved' then
    raise exception 'Bu borç zaten ödenmiş';
  end if;
  if exists (select 1 from public.payments
              where dues_charge_id = new.dues_charge_id and status = 'pending') then
    raise exception 'Bu borç için bekleyen bir ödeme bildirimi zaten var';
  end if;
  if new.amount > public.charge_remaining(new.dues_charge_id) then
    raise exception 'Ödeme tutarı kalan borcu aşamaz';
  end if;
  -- Sunucu UTC, kullanıcı UTC+3: "bugün" tarihli bildirim bir gün ileride görünebilir
  if new.payment_date > current_date + 1 then
    raise exception 'Ödeme tarihi gelecekte olamaz';
  end if;

  new.reported_by := coalesce(new.reported_by, public.current_profile_id());
  return new;
end;
$$;

create trigger payments_before_insert
  before insert on public.payments
  for each row execute function public.payments_before_insert();

create function public.payments_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.dues_charges set status = 'payment_reported' where id = new.dues_charge_id;
  perform public.notify_admins('Yeni ödeme bildirimi', 'Onay bekleyen bir dekont var.',
            'payment', 'payments', new.id, new.reported_by);
  return new;
end;
$$;

create trigger payments_after_insert
  after insert on public.payments
  for each row execute function public.payments_after_insert();

-- Ödeme onay / red. Başka hiçbir yoldan payments güncellenemez (UPDATE policy yok).
create function public.review_payment(p_payment_id uuid, p_approve boolean, p_note text default null)
returns public.payments
language plpgsql security definer set search_path = public as $$
declare
  v_pay public.payments;
  v_charge public.dues_charges;
  v_building public.buildings;
  v_admin uuid := public.current_profile_id();
  v_new_paid numeric;
  v_fee numeric;
  v_building_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Bu işlem için yetkiniz yok' using errcode = '42501';
  end if;

  select * into v_pay from public.payments where id = p_payment_id for update;
  if not found then raise exception 'Ödeme bulunamadı'; end if;
  if v_pay.status <> 'pending' then raise exception 'Bu ödeme zaten sonuçlandırılmış'; end if;
  if not p_approve and coalesce(btrim(p_note), '') = '' then
    raise exception 'Reddetme gerekçesi zorunludur';
  end if;

  select * into v_charge from public.dues_charges where id = v_pay.dues_charge_id for update;
  select b.* into v_building
    from public.units u join public.buildings b on b.id = u.building_id
   where u.id = v_charge.unit_id;

  if p_approve then
    v_new_paid := v_charge.paid_amount + v_pay.amount;
    v_fee := public.calc_late_fee(v_charge.amount, v_charge.due_date,
                                  v_building.late_fee_enabled, v_building.late_fee_rate);

    update public.payments
       set status = 'approved', reviewed_by = v_admin, reviewed_at = now(), review_note = p_note,
           receipt_no = 'MKB-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.receipt_seq')::text, 6, '0')
     where id = v_pay.id
     returning * into v_pay;

    if v_new_paid >= v_charge.amount + v_fee then
      update public.dues_charges
         set paid_amount = v_new_paid, status = 'approved', late_fee_charged = v_fee
       where id = v_charge.id;
    else
      update public.dues_charges
         set paid_amount = v_new_paid, status = 'pending'
       where id = v_charge.id;
    end if;

    insert into public.incomes (building_id, category, amount, income_date, description, related_payment_id, created_by)
    values (v_building.id, 'dues_collection', v_pay.amount, v_pay.payment_date,
            coalesce(v_charge.description, 'Aidat tahsilatı') || ' — ' || v_pay.receipt_no,
            v_pay.id, v_admin);

    perform public.notify(v_pay.reported_by, 'Ödemeniz onaylandı',
              'Makbuz no: ' || v_pay.receipt_no, 'payment', 'payments', v_pay.id);
  else
    update public.payments
       set status = 'rejected', reviewed_by = v_admin, reviewed_at = now(), review_note = btrim(p_note)
     where id = v_pay.id
     returning * into v_pay;

    update public.dues_charges set status = 'pending' where id = v_charge.id and status = 'payment_reported';

    perform public.notify(v_pay.reported_by, 'Ödeme bildiriminiz reddedildi',
              btrim(p_note), 'payment', 'payments', v_pay.id);
  end if;

  return v_pay;
end;
$$;

-- ===========================================================================
-- Arıza talepleri
-- ===========================================================================
create function public.maintenance_status_label(p_status public.maintenance_status) returns text
language sql immutable as $$
  select case p_status
    when 'open' then 'Açık' when 'assigned' then 'Atandı' when 'in_progress' then 'İşlemde'
    when 'completed' then 'Tamamlandı' when 'cancelled' then 'İptal' end
$$;

-- Açık → Atandı → İşlemde → Tamamlandı  |  (tamamlanmamış herhangi bir adım) → İptal
create function public.maintenance_transition_allowed(
  p_from public.maintenance_status, p_to public.maintenance_status
) returns boolean
language sql immutable as $$
  select (p_from, p_to) in (
    ('open', 'assigned'), ('open', 'cancelled'),
    ('assigned', 'assigned'), ('assigned', 'in_progress'), ('assigned', 'cancelled'),
    ('in_progress', 'completed'), ('in_progress', 'cancelled')
  )
$$;

create function public.assign_maintenance_request(p_request_id uuid, p_vendor_id uuid)
returns public.maintenance_requests
language plpgsql security definer set search_path = public as $$
declare
  v_req public.maintenance_requests;
  v_vendor public.profiles;
begin
  if not public.is_admin() then
    raise exception 'Bu işlem için yetkiniz yok' using errcode = '42501';
  end if;
  select * into v_vendor from public.profiles where id = p_vendor_id and role = 'vendor' and is_active;
  if not found then raise exception 'Geçerli bir teknisyen seçin'; end if;

  select * into v_req from public.maintenance_requests where id = p_request_id for update;
  if not found then raise exception 'Arıza talebi bulunamadı'; end if;
  if not public.maintenance_transition_allowed(v_req.status, 'assigned') then
    raise exception 'Bu talep artık atanamaz';
  end if;

  update public.maintenance_requests
     set assigned_to = p_vendor_id, status = 'assigned'
   where id = p_request_id
   returning * into v_req;

  insert into public.maintenance_updates (maintenance_request_id, user_id, message, status)
  values (p_request_id, public.current_profile_id(),
          'Talep ' || coalesce(nullif(v_vendor.full_name, ''), 'teknisyen') || ' kişisine atandı', 'assigned');

  return v_req;
end;
$$;

create function public.update_maintenance_status(
  p_request_id uuid, p_status public.maintenance_status,
  p_message text default null, p_photo_url text default null
) returns public.maintenance_requests
language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := public.current_profile_id();
  v_role public.user_role;
  v_req public.maintenance_requests;
begin
  if v_me is null then raise exception 'Oturum bulunamadı' using errcode = '42501'; end if;
  select role into v_role from public.profiles where id = v_me;

  if p_status in ('open', 'assigned') then
    raise exception 'Atama için assign_maintenance_request kullanılmalıdır';
  end if;

  select * into v_req from public.maintenance_requests where id = p_request_id for update;
  if not found then raise exception 'Arıza talebi bulunamadı'; end if;
  if not public.maintenance_transition_allowed(v_req.status, p_status) then
    raise exception 'Bu durum geçişi yapılamaz';
  end if;

  if v_role = 'vendor' then
    if v_req.assigned_to is distinct from v_me or p_status not in ('in_progress', 'completed') then
      raise exception 'Bu işlem için yetkiniz yok' using errcode = '42501';
    end if;
  elsif v_role = 'resident' then
    if v_req.created_by <> v_me or p_status <> 'cancelled' or v_req.status not in ('open', 'assigned') then
      raise exception 'Bu işlem için yetkiniz yok' using errcode = '42501';
    end if;
  end if;  -- admin: tüm geçerli geçişler

  update public.maintenance_requests
     set status = p_status,
         completed_at = case when p_status = 'completed' then now() else completed_at end
   where id = p_request_id
   returning * into v_req;

  insert into public.maintenance_updates (maintenance_request_id, user_id, message, photo_url, status)
  values (p_request_id, v_me, p_message, p_photo_url, p_status);

  return v_req;
end;
$$;

-- Yeni talep => yöneticilere bildirim
create function public.maintenance_requests_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.notify_admins('Yeni arıza talebi', new.title, 'maintenance',
            'maintenance_requests', new.id, new.created_by);
  return new;
end;
$$;

create trigger maintenance_requests_after_insert
  after insert on public.maintenance_requests
  for each row execute function public.maintenance_requests_after_insert();

-- Güncelleme / yorum => ilgili taraflara bildirim (talep sahibi, atanan teknisyen, yönetici)
create function public.maintenance_updates_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_req public.maintenance_requests;
  v_actor_role public.user_role;
  v_title text;
begin
  select * into v_req from public.maintenance_requests where id = new.maintenance_request_id;
  select role into v_actor_role from public.profiles where id = new.user_id;

  v_title := case when new.status is not null
                  then 'Arıza talebi: ' || public.maintenance_status_label(new.status)
                  else 'Arıza talebine yeni yorum' end;

  insert into public.notifications (user_id, title, body, type, related_table, related_id)
  select distinct r.pid, v_title, v_req.title, 'maintenance'::public.notification_type, 'maintenance_requests', v_req.id
    from (
      select v_req.created_by as pid
      union select v_req.assigned_to
      union select p.id from public.profiles p
             where p.role = 'admin' and p.is_active and v_actor_role <> 'admin'
    ) r
    join public.profiles pr on pr.id = r.pid and pr.is_active
   where r.pid is not null and r.pid <> new.user_id;
  return new;
end;
$$;

create trigger maintenance_updates_after_insert
  after insert on public.maintenance_updates
  for each row execute function public.maintenance_updates_after_insert();

-- ===========================================================================
-- Duyurular: yayınlanınca tüm sakinlere uygulama içi bildirim; push yalnızca "acil" için
-- ===========================================================================
create function public.announcements_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- TODO: gelecekte yayınlanacak (published_at > now()) duyurular için zamanlanmış bildirim
  if new.published_at <= now() then
    insert into public.notifications (user_id, title, body, type, related_table, related_id, send_push)
    select distinct r.pid,
           case new.importance when 'urgent' then 'ACİL: ' || new.title else new.title end,
           left(new.body, 140), 'announcement'::public.notification_type, 'announcements', new.id,
           new.importance = 'urgent'
      from (
        select ur.profile_id as pid from public.unit_residents ur where ur.is_active
        union
        select u.owner_profile_id from public.units u where u.owner_profile_id is not null
      ) r
      join public.profiles p on p.id = r.pid and p.is_active
     where r.pid is distinct from new.created_by;
  end if;
  return new;
end;
$$;

create trigger announcements_after_insert
  after insert on public.announcements
  for each row execute function public.announcements_after_insert();

-- ===========================================================================
-- Fonksiyon yetkileri: varsayılan olarak hiçbiri istemciye açık değil
-- ===========================================================================
revoke execute on all functions in schema public from public, anon, authenticated;

-- RLS policy'lerinin ve view'ların kullandığı yardımcılar
grant execute on function
  public.current_profile_id(), public.is_admin(), public.is_vendor(),
  public.my_unit_ids(), public.is_unit_member(uuid), public.is_building_member(),
  public.calc_late_fee(numeric, date, boolean, numeric)
  to authenticated;

-- İstemcinin çağırabildiği RPC'ler (her biri kendi içinde yetki kontrolü yapar)
grant execute on function
  public.generate_dues_period(uuid, date, date),
  public.distribute_expense(uuid, date, public.distribution_method),
  public.review_payment(uuid, boolean, text),
  public.assign_maintenance_request(uuid, uuid),
  public.update_maintenance_status(uuid, public.maintenance_status, text, text),
  public.maintenance_status_label(public.maintenance_status)
  to authenticated;
