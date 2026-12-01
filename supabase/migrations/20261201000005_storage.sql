-- Apartman Yönetimi — 05: Storage bucket'ları ve policy'ler
--
-- Tüm bucket'lar PRIVATE. Veritabanında Storage yolu (path) saklanır; istemci kısa ömürlü
-- signed URL ister.
--
-- Yol kuralı (yükleme):   <auth.uid()>/<kayıt-id>/<dosya-adı>
--   payment-proofs    -> <auth.uid()>/<payment_id>/<uuid>.jpg|pdf     (sakin yükler)
--   maintenance-photos-> <auth.uid()>/<request_id>/<uuid>.jpg         (sakin / teknisyen yükler)
--   expense-receipts  -> yalnızca yönetici
--   payment-receipts  -> yalnızca yönetici yükler; ilgili daire sakini okur
--
-- Okuma: dosya yolu ilgili tablo satırında (proof_url, photo_url, receipt_url) geçiyorsa ve
-- kullanıcı o satırı RLS ile görebiliyorsa dosyayı da görebilir. Böylece erişim, tablo
-- policy'leriyle aynı kuralı izler.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('payment-proofs',     'payment-proofs',     false, 10485760,
     array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf']),
  ('payment-receipts',   'payment-receipts',   false, 10485760,
     array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('expense-receipts',   'expense-receipts',   false, 10485760,
     array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf']),
  ('maintenance-photos', 'maintenance-photos', false, 10485760,
     array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do nothing;

-- Yönetici: dört bucket'ta tam yetki
create policy "app_storage_admin_all" on storage.objects
  for all to authenticated
  using (
    bucket_id in ('payment-proofs', 'payment-receipts', 'expense-receipts', 'maintenance-photos')
    and public.is_admin()
  )
  with check (
    bucket_id in ('payment-proofs', 'payment-receipts', 'expense-receipts', 'maintenance-photos')
    and public.is_admin()
  );

-- Yükleme: kullanıcı yalnızca kendi klasörüne (ilk dizin = auth.uid()) yükleyebilir
create policy "app_storage_insert_own_folder" on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('payment-proofs', 'maintenance-photos')
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.is_building_member()
  );

-- Yarım kalan yüklemeyi silebilmek için kendi klasöründeki dosyayı silebilir
create policy "app_storage_delete_own_folder" on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('payment-proofs', 'maintenance-photos')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Okuma: yükleyen kişi
create policy "app_storage_select_own_folder" on storage.objects
  for select to authenticated
  using (
    bucket_id in ('payment-proofs', 'maintenance-photos')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Okuma: dekont — ödemeyi (RLS ile) görebilen kullanıcı
create policy "app_storage_select_payment_proof" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'payment-proofs'
    and exists (select 1 from public.payments p where p.proof_url = storage.objects.name)
  );

-- Okuma: makbuz
create policy "app_storage_select_payment_receipt" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'payment-receipts'
    and exists (select 1 from public.payments p where p.receipt_url = storage.objects.name)
  );

-- Okuma: arıza fotoğrafı — talebi veya güncellemeyi (RLS ile) görebilen kullanıcı
create policy "app_storage_select_maintenance_photo" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'maintenance-photos'
    and (
      exists (select 1 from public.maintenance_requests r where r.photo_url = storage.objects.name)
      or exists (select 1 from public.maintenance_updates u where u.photo_url = storage.objects.name)
    )
  );
