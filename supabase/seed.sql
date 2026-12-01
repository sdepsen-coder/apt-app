-- Geliştirme için örnek apartman kaydı (MVP'de tek apartman).
-- İlk yönetici için README'deki "İlk yöneticiyi atama" bölümüne bakın.
insert into public.buildings (name, address, iban, default_monthly_dues, late_fee_enabled, late_fee_rate)
select 'Örnek Apartmanı', 'Örnek Mah. Örnek Sok. No:1, İstanbul', 'TR330006100519786457841326', 1250.00, false, 2.00
where not exists (select 1 from public.buildings);
