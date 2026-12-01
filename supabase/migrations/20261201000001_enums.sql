-- Apartman Yönetimi — 01: enum tipleri
-- Tüm migration'lar idempotent değildir; `supabase db reset` ile sıfırdan çalıştırılır.

create type public.user_role as enum ('admin', 'resident', 'vendor');

create type public.resident_relationship as enum ('owner', 'tenant', 'family', 'other');

create type public.period_status as enum ('draft', 'open', 'closed');

create type public.charge_type as enum ('dues', 'extra', 'late_fee');

-- Bekliyor / Ödeme Bildirildi / Onaylandı / Gecikti
-- 'overdue' değeri kayıtta tutulabilir ama asıl "Gecikti" durumu v_dues_charges.display_status ile hesaplanır.
create type public.charge_status as enum ('pending', 'payment_reported', 'approved', 'overdue');

create type public.payment_method as enum ('bank_transfer', 'cash', 'other');

create type public.payment_status as enum ('pending', 'approved', 'rejected');

create type public.expense_category as enum (
  'electricity', 'water', 'natural_gas', 'elevator', 'cleaning',
  'security', 'staff', 'maintenance', 'other'
);

create type public.income_category as enum ('dues_collection', 'penalty', 'rent', 'other');

-- Gider dağıtım stratejisi. İlk sürümde yalnızca 'equal' uygulanır.
-- TODO: 'area' (m²), 'occupants' (kişi sayısı), 'meter' (sayaç) stratejileri eklenecek.
create type public.distribution_method as enum ('equal', 'area', 'occupants', 'meter');

create type public.maintenance_category as enum (
  'electricity', 'water', 'elevator', 'door', 'heating', 'cleaning', 'security', 'other'
);

create type public.maintenance_priority as enum ('low', 'normal', 'high', 'urgent');

create type public.maintenance_status as enum ('open', 'assigned', 'in_progress', 'completed', 'cancelled');

create type public.announcement_importance as enum ('normal', 'important', 'urgent');

create type public.notification_type as enum ('dues', 'payment', 'maintenance', 'announcement', 'system');
