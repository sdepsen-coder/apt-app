-- Apartman Yönetimi — 07: makbuz dosyası, ek borç RPC'si, rapor fonksiyonları

-- ===========================================================================
-- review_payment: onay sırasında isteğe bağlı makbuz dosyası (Storage yolu) eklenebilir
-- ===========================================================================
drop function public.review_payment(uuid, boolean, text);

create function public.review_payment(
  p_payment_id uuid, p_approve boolean, p_note text default null, p_receipt_url text default null
) returns public.payments
language plpgsql security definer set search_path = public as $$
declare
  v_pay public.payments;
  v_charge public.dues_charges;
  v_building public.buildings;
  v_admin uuid := public.current_profile_id();
  v_new_paid numeric;
  v_fee numeric;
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
           receipt_url = nullif(btrim(p_receipt_url), ''),
           receipt_no = 'MKB-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.receipt_seq')::text, 6, '0')
     where id = v_pay.id
     returning * into v_pay;

    if v_new_paid >= v_charge.amount + v_fee then
      update public.dues_charges
         set paid_amount = v_new_paid, status = 'approved', late_fee_charged = v_fee
       where id = v_charge.id;
    else
      update public.dues_charges set paid_amount = v_new_paid, status = 'pending' where id = v_charge.id;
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
-- Daire bazlı ek borç (su, otopark, özel gider…)
-- ===========================================================================
create function public.add_extra_charge(
  p_unit_id uuid, p_amount numeric, p_description text, p_due_date date
) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Bu işlem için yetkiniz yok' using errcode = '42501';
  end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Tutar sıfırdan büyük olmalıdır'; end if;
  if coalesce(btrim(p_description), '') = '' then raise exception 'Açıklama zorunludur'; end if;
  if not exists (select 1 from public.units where id = p_unit_id) then raise exception 'Daire bulunamadı'; end if;

  insert into public.dues_charges (unit_id, charge_type, amount, description, due_date, created_by)
  values (p_unit_id, 'extra', round(p_amount, 2), btrim(p_description), p_due_date, public.current_profile_id())
  returning id into v_id;

  perform public.notify_unit(p_unit_id, 'Yeni borç eklendi', btrim(p_description), 'dues', 'dues_charges', v_id);
  return v_id;
end;
$$;

-- ===========================================================================
-- Raporlar (yalnızca yönetici)
-- ===========================================================================
-- Seçilen ayın aidat tahsilat özeti. Oran, anapara üzerinden hesaplanır (faiz hariç).
create function public.report_collection(p_period date)
returns table (
  period_id uuid, period_start date, total_charged numeric, total_collected numeric, collection_rate numeric,
  units_total integer, units_paid integer, units_reported integer, units_overdue integer, units_pending integer
)
language plpgsql stable set search_path = public as $$
declare
  v_start date := date_trunc('month', p_period)::date;
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Bu işlem için yetkiniz yok' using errcode = '42501';
  end if;
  select dp.id into v_id from public.dues_periods dp where dp.period = v_start limit 1;

  return query
  select v_id, v_start,
         coalesce(sum(c.amount), 0),
         coalesce(sum(least(c.paid_amount, c.amount)), 0),
         case when coalesce(sum(c.amount), 0) = 0 then 0::numeric
              else round(sum(least(c.paid_amount, c.amount)) / sum(c.amount) * 100, 1) end,
         count(*)::integer,
         (count(*) filter (where c.display_status = 'approved'))::integer,
         (count(*) filter (where c.display_status = 'payment_reported'))::integer,
         (count(*) filter (where c.display_status = 'overdue'))::integer,
         (count(*) filter (where c.display_status = 'pending'))::integer
    from public.v_dues_charges c
   where c.dues_period_id = v_id and c.charge_type = 'dues';
end;
$$;

-- Açık bakiyesi olan daireler (faiz dahil kalan tutar)
create function public.report_unpaid_units()
returns table (unit_id uuid, open_count integer, remaining_total numeric, overdue_total numeric, oldest_due_date date)
language plpgsql stable set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Bu işlem için yetkiniz yok' using errcode = '42501';
  end if;
  return query
  select c.unit_id, count(*)::integer, sum(c.remaining_amount),
         coalesce(sum(c.remaining_amount) filter (where c.display_status = 'overdue'), 0),
         min(c.due_date)
    from public.v_dues_charges c
   where c.status <> 'approved' and c.remaining_amount > 0
   group by c.unit_id
   order by sum(c.remaining_amount) desc;
end;
$$;

create function public.report_income_expense(p_year integer)
returns table (month_no integer, income numeric, expense numeric)
language plpgsql stable set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Bu işlem için yetkiniz yok' using errcode = '42501';
  end if;
  return query
  select m,
         coalesce((select sum(i.amount) from public.incomes i
                    where i.income_date >= make_date(p_year, m, 1)
                      and i.income_date < (make_date(p_year, m, 1) + interval '1 month')), 0),
         coalesce((select sum(e.amount) from public.expenses e
                    where e.expense_date >= make_date(p_year, m, 1)
                      and e.expense_date < (make_date(p_year, m, 1) + interval '1 month')), 0)
    from generate_series(1, 12) m;
end;
$$;

create function public.report_maintenance_status()
returns table (status public.maintenance_status, total integer)
language plpgsql stable set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Bu işlem için yetkiniz yok' using errcode = '42501';
  end if;
  return query
  select e.s, count(r.id)::integer
    from unnest(enum_range(null::public.maintenance_status)) as e(s)
    left join public.maintenance_requests r on r.status = e.s
   group by e.s
   order by e.s;
end;
$$;

-- ===========================================================================
-- Yetkiler (yeni fonksiyonlar varsayılan olarak herkese açık olur; kapat, sonra aç)
-- ===========================================================================
revoke execute on function
  public.review_payment(uuid, boolean, text, text),
  public.add_extra_charge(uuid, numeric, text, date),
  public.report_collection(date),
  public.report_unpaid_units(),
  public.report_income_expense(integer),
  public.report_maintenance_status()
  from public, anon, authenticated;

grant execute on function
  public.review_payment(uuid, boolean, text, text),
  public.add_extra_charge(uuid, numeric, text, date),
  public.report_collection(date),
  public.report_unpaid_units(),
  public.report_income_expense(integer),
  public.report_maintenance_status()
  to authenticated;
