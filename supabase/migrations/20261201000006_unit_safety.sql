-- Apartman Yönetimi — 06: daire/kullanıcı yönetimi güvenlik önlemleri

-- Finansal geçmiş, daire silinirken zincirleme silinmesin (daire silinmez, pasife alınır).
alter table public.dues_charges
  drop constraint dues_charges_unit_id_fkey,
  add constraint dues_charges_unit_id_fkey
    foreign key (unit_id) references public.units (id) on delete restrict;

alter table public.payments
  drop constraint payments_unit_id_fkey,
  add constraint payments_unit_id_fkey
    foreign key (unit_id) references public.units (id) on delete restrict;

-- Son aktif yönetici pasife alınamaz / rolü düşürülemez (kilitlenmeyi önler).
create function public.guard_last_admin() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.role = 'admin' and old.is_active
     and (new.role <> 'admin' or not new.is_active)
     and not exists (
       select 1 from public.profiles
        where role = 'admin' and is_active and id <> old.id
     ) then
    raise exception 'Son aktif yönetici pasife alınamaz veya rolü değiştirilemez';
  end if;
  return new;
end;
$$;

create trigger guard_last_admin
  before update of role, is_active on public.profiles
  for each row execute function public.guard_last_admin();

revoke execute on function public.guard_last_admin() from public, anon, authenticated;
