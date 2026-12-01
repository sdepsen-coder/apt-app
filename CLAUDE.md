# apartman-app — geliştirici rehberi

Tek apartman için yönetim uygulaması: Expo SDK 58 (TypeScript strict, Expo Router, NativeWind v4) + Supabase.
Kurulum ve kullanım için README.md'ye bakın.

## Komutlar

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # ESLint
npm run format      # Prettier
npm test            # Vitest: unit + PGlite üzerinde migration/RLS testleri
```

Bir görevi bitirmeden önce dördünü de çalıştırın.

## Kurallar

- **UI doğrudan Supabase çağırmaz.** `@/lib/supabase` yalnızca `services/` ve `lib/` içinde import edilir (ESLint zorunlu kılar). Ekranlar `features/*/queries.ts` hook'larını kullanır.
- **Yetki kontrolü istemcide yapılmaz.** Rota guard'ları yalnızca UX içindir; asıl koruma RLS ve RPC'lerdedir. Ödeme, arıza durumu, bildirim gibi tablolarda doğrudan UPDATE policy'si bilerek yoktur.
- **İş kuralı değişikliği = migration + test.** Mevcut migration'ı düzenlemek yerine yeni numaralı dosya ekleyin (`supabase/migrations/2026…_NN_*.sql`) ve `tests/db/` altında RLS/akış testi yazın. Yeni fonksiyonlarda `revoke execute … from public, anon, authenticated`, ardından gerekli `grant` unutulmamalı.
- **Türkçe arayüz.** Kullanıcıya görünen metinler Türkçe; hata mesajları `lib/errors.ts` üzerinden çevrilir, teknik detay sızdırılmaz. Para `formatTRY` (1.250,00 ₺), tarih `formatDate` (GG.AA.YYYY).
- **Expo paketleri:** `expo install` ağ kısıtında çalışmayabilir; sürümler `node_modules/expo/bundledNativeModules.json` ile uyumlu seçilmelidir.
- NativeWind: `className` yalnızca kayıtlı bileşenlerde çalışır. Üçüncü parti bileşen için `lib/nativewind-setup.ts` içinde `cssInterop` kaydı yapın.
- Dosya yolu kuralı (Storage): `<auth.uid()>/<kayıt-id>/<dosya-id>.<uzantı>` (bkz. `supabase/migrations/…_05_storage.sql`).
