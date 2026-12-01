# Apartman Yönetimi (apartman-app)

Türkiye'de tek bir apartman için aidat, gider, arıza ve duyuru yönetimi yapan mobil uygulama.

- **Mobil:** React Native + Expo (SDK 58), TypeScript (strict), Expo Router, NativeWind v4
- **State:** Zustand (oturum/profil) + TanStack Query (sunucu verisi)
- **Form:** React Hook Form + Zod (Türkçe mesajlar)
- **Backend:** Supabase (PostgreSQL + Auth + Storage), Row Level Security
- **Test:** Vitest (unit + PGlite üzerinde veritabanı/RLS entegrasyon testleri)

## Durum

| Adım | Modül                                                                      | Durum |
| ---- | -------------------------------------------------------------------------- | ----- |
| 1    | Proje iskeleti, klasör yapısı, lint/format/test                            | ✅    |
| 2    | Veritabanı şeması, RPC'ler, RLS, Storage policy'leri                       | ✅    |
| 3    | Auth (kayıt, giriş, çıkış, şifre sıfırlama), rol bazlı yönlendirme, profil | ✅    |
| 4    | Daire / sakin yönetimi                                                     | ⏳    |
| 5    | Aidat, ödeme bildirimi ve onay                                             | ✅    |
| 6    | Gider / gelir                                                              | ✅    |
| 7    | Arıza talepleri                                                            | ✅    |
| 8    | Duyurular + push bildirim                                                  | ✅    |
| 9    | Raporlar                                                                   | ✅    |

Tüm MVP modülleri uygulanmıştır. Veritabanı katmanı (tablolar, iş kuralı RPC'leri, RLS, Storage policy'leri) PGlite üzerinde otomatik testlerle doğrulanmıştır; mobil ekranlar TypeScript/ESLint/Metro bundle ile derleme düzeyinde doğrulanmıştır ancak **gerçek bir cihazda ve gerçek bir Supabase projesinde henüz çalıştırılmamıştır** — aşağıdaki manuel test listelerini izleyin.

## Kurulum

Gereksinimler: Node 20+ ve bir [Supabase](https://supabase.com) projesi.

```bash
npm install
cp .env.example .env
```

`.env` içine Supabase projenizin **Settings → API** sayfasındaki `Project URL` ve `anon public` anahtarını yazın:

```
EXPO_PUBLIC_SUPABASE_URL=https://xxxxxxxx.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

> `EXPO_PUBLIC_` değişkenleri uygulama paketine gömülür. **`service_role` anahtarını asla buraya koymayın.** `.env` dosyaları `.gitignore`'dadır; yalnızca `.env.example` repoda durur.

## Supabase kurulumu

### 1. Migration'ları çalıştırma

`supabase/migrations/` altındaki dosyalar sırayla uygulanmalıdır:

| Dosya                     | İçerik                                                                   |
| ------------------------- | ------------------------------------------------------------------------ |
| `…01_enums.sql`           | Enum tipleri (roller, durumlar, kategoriler)                             |
| `…02_tables.sql`          | Tablolar, kısıtlar, index'ler                                            |
| `…03_functions.sql`       | Rol yardımcıları, trigger'lar, RPC'ler, `v_dues_charges` view'ı          |
| `…04_rls.sql`             | Row Level Security policy'leri                                           |
| `…05_storage.sql`         | Private bucket'lar ve Storage policy'leri                                |
| `…07_finance_reports.sql` | Makbuz dosyalı `review_payment`, `add_extra_charge`, rapor fonksiyonları |

**Supabase CLI ile (önerilen):**

```bash
npx supabase@latest login
npx supabase@latest link --project-ref <proje-ref>
npx supabase@latest db push
```

Örnek apartman kaydı için `supabase/seed.sql` dosyasını SQL Editor'de çalıştırabilirsiniz (veya yönetici girişinden sonra apartman bilgilerini kendiniz girin).

**Yerel geliştirme (Docker gerekir):**

```bash
npx supabase@latest init      # yalnızca supabase/config.toml yoksa
npx supabase@latest start
npx supabase@latest db reset  # migration'ları ve seed.sql'i uygular
```

**Elle:** SQL Editor'de dosyaları numara sırasıyla yapıştırıp çalıştırın.

### 2. İlk yöneticiyi atama

Güvenlik gereği kimse uygulamadan kendini yönetici yapamaz (kayıt her zaman `resident` rolüyle açılır; rol değişikliği trigger ile engellenir). İlk yönetici için:

1. Uygulamadan normal şekilde kayıt olun.
2. Supabase **SQL Editor**'de (service role olarak çalışır) şunu çalıştırın:

```sql
update public.profiles set role = 'admin' where email = 'yonetici@ornek.com';
```

Bundan sonrası uygulamadan yönetilir. Teknisyen rolü de aynı şekilde yönetici tarafından atanır (`role = 'vendor'`).

### 3. Auth ayarları

**Authentication → URL Configuration → Redirect URLs** listesine ekleyin:

- `apartman://reset-password` (development build / production)
- `exp://**` (yalnızca Expo Go ile test edecekseniz)

**Authentication → Providers → Email:** E-posta doğrulamasını açık/kapalı bırakabilirsiniz; uygulama ikisini de destekler. Production için doğrulamayı açık tutun ve özel SMTP tanımlayın (Supabase'in varsayılan SMTP'si saatlik çok düşük sınıra sahiptir).

Telefon doğrulaması ileride eklenecek şekilde `profiles.phone` ve `services/auth.service.ts` ayrılmıştır; auth katmanı UI'dan bağımsızdır.

### 4. Push bildirimi (Edge Function)

Uygulama içi bildirimler ve push'un sunucu tarafı `supabase/functions/send-push` fonksiyonudur: `notifications` tablosuna satır eklenince (ödeme sonucu, arıza güncellemesi, **acil duyuru** vb.) kullanıcının cihazlarına Expo Push ile gönderir.

```bash
npx supabase@latest functions deploy send-push --no-verify-jwt
npx supabase@latest secrets set PUSH_WEBHOOK_SECRET=<uzun-rastgele-metin>
```

Ardından Supabase Dashboard → **Database → Webhooks** → yeni webhook: tablo `public.notifications`, olay **INSERT**, tür **Supabase Edge Function** → `send-push`, HTTP header `x-webhook-secret: <aynı metin>`.

İstemci tarafı için `npx eas-cli@latest init` ile bir EAS projesi oluşturun (token almak için `projectId` gerekir) ve development build kullanın. Android'de Expo Go uzaktan push'u desteklemez.

> Duyurularda yalnızca **acil** önem derecesi push gönderir (`notifications.send_push`); diğerleri uygulama içi bildirim olarak düşer.

## Geliştirme

```bash
npm start            # Metro + Expo dev server
npm run android      # veya: npm run ios
```

Push bildirimi gibi native modüller **Expo Go'da sınırlıdır**; development build önerilir:

```bash
npx expo run:android            # yerel (Android Studio gerekir)
npx expo run:ios                # yerel (macOS + Xcode)
npx eas-cli@latest build --profile development --platform android   # bulutta
```

`app.json` içindeki `com.example.apartman` paket kimliğini kendi kimliğinizle değiştirin.

### EAS ile derleme (development / preview / production)

`eas.json` üç profil tanımlar: `development` (development client, dahili dağıtım APK), `preview` (dahili APK) ve `production`.

```bash
npx eas-cli@latest init                                   # EAS projesini oluşturur (push için gerekli projectId)
npx eas-cli@latest env:create --name EXPO_PUBLIC_SUPABASE_URL --value https://xxxx.supabase.co --visibility plaintext --environment development --environment preview --environment production
npx eas-cli@latest env:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value <anon-key> --visibility plaintext --environment development --environment preview --environment production
npx eas-cli@latest build --profile development --platform android
```

`.env` dosyası buluta yüklenmez; derleme için `EXPO_PUBLIC_*` değişkenlerini EAS ortam değişkeni olarak tanımlayın. Yine de yalnızca anon (public) anahtar kullanın.

### Sürekli entegrasyon

`.github/workflows/ci.yml`, her PR ve `main` push'unda `typecheck`, `lint`, `format:check` ve `npm test` (unit + migration/RLS testleri) çalıştırır.

### Komutlar

```bash
npm run typecheck     # tsc --noEmit (strict)
npm run lint          # ESLint
npm run format        # Prettier
npm test              # Vitest (unit + DB/RLS entegrasyon)
```

## Mimari

```
app/            Expo Router rotaları: (auth), (resident), (admin), (vendor), reset-password
features/       Özellik bazlı mantık: auth (store, şemalar), profile, …
components/     Ortak UI (components/ui) ve navigasyon yardımcıları
services/       Supabase'e TEK erişim noktası (auth.service, profile.service, …)
lib/            supabase client, env, format (₺ / GG.AA.YYYY), hata çevirisi, query client
hooks/          Ortak hook'lar (örn. useIsOnline)
types/          Domain tipleri
constants/      Rol/tema sabitleri
supabase/       migrations, seed
tests/          unit/ ve db/ (PGlite) testleri
```

Kurallar:

- **UI bileşenleri doğrudan Supabase çağırmaz.** `@/lib/supabase` yalnızca `services/` ve `lib/` içinde import edilebilir (ESLint kuralı zorunlu kılar).
- **Yetki kontrolü istemcide yapılmaz.** Rota guard'ları yalnızca UX içindir; asıl koruma RLS'tir. İş kuralları (ödeme onayı, arıza durum geçişleri, tahakkuk, gider dağıtımı) veritabanı RPC'lerindedir.
- Hata mesajları `lib/errors.ts` ile Türkçeye çevrilir; teknik detay kullanıcıya sızdırılmaz.

### Yetki modeli (özet)

| Rol        | Erişim                                                     |
| ---------- | ---------------------------------------------------------- |
| `admin`    | Apartmandaki tüm veri                                      |
| `resident` | Yalnızca kendi dairesine bağlı aidat, ödeme, arıza, duyuru |
| `vendor`   | Yalnızca kendisine atanan arızalar                         |

- Ödemeler, bildirimler ve arıza durumları için doğrudan `UPDATE` policy'si **yoktur**; yalnızca `review_payment`, `assign_maintenance_request`, `update_maintenance_status` RPC'leri değiştirir.
- Storage bucket'ları private'tır. Dosya yolu kuralı: `<auth.uid()>/<kayıt-id>/<dosya>`. Okuma, ilgili tablo satırını RLS ile görebilmeye bağlıdır.

### Aidat / gecikme faizi

- `buildings.default_monthly_dues` + `units.monthly_dues_amount` (daireye özel, opsiyonel) aylık aidat şablonudur. `generate_dues_period()` her aktif daire için borç üretir.
- "Gecikti" durumu saklanmaz, `v_dues_charges.display_status` ile türetilir.
- Gecikme faizi **kapatılabilir** (`buildings.late_fee_enabled`) ve basittir: gecikilen her başlamış ay için `tutar × oran%`. Tam ödenince faiz dondurulur.
- Gider dağıtımı: `distribute_expense()` şimdilik yalnızca **eşit** dağıtır; `distribution_method` enum'u ve `units.area_m2` / `units.resident_count` kolonları m², kişi ve sayaç bazlı dağıtım için ayrılmıştır.

## Test

```bash
npm test
```

- `tests/unit/` — para/tarih biçimleri, hata çevirisi, Zod şemaları.
- `tests/db/` — migration'ları PGlite (WASM Postgres) üzerinde, Supabase'in `auth`/`storage` şemalarını taklit ederek gerçekten çalıştırır ve RLS'i rol bazında doğrular (kayıt/rol yükseltme, aidat tahakkuku, ödeme bildir→onayla/reddet, kısmi ödeme, gecikme faizi, gider dağıtımı, arıza akışı, duyuru bildirimi, Storage erişimi).

> PGlite gerçek Supabase değildir; `auth.uid()` ve `storage.foldername()` taklittir. Yayın öncesi gerçek bir Supabase projesinde aşağıdaki checklist'i elle de çalıştırın.

### Auth / iskelet test checklist'i (manuel)

- [ ] `.env` boşken uygulama "Yapılandırma eksik" ekranını gösteriyor
- [ ] İlk açılışta onboarding gösteriliyor; "Geç/Başla" sonrası bir daha gösterilmiyor
- [ ] Hatalı şifre → "E-posta veya şifre hatalı."; şifre kuralları Türkçe doğrulanıyor
- [ ] Kayıt → (doğrulama açıksa) "E-postanızı doğrulayın" ekranı; kapalıysa doğrudan sakin ana ekranı
- [ ] Yeni kayıt `resident` rolünde; yönetici SQL ile `admin` yapınca çıkış-giriş sonrası yönetici sekmeleri görünüyor
- [ ] Sakin, yönetici rotalarına gidemiyor (rol guard)
- [ ] Şifremi unuttum → e-posta geliyor → bağlantı uygulamayı `reset-password` ekranında açıyor → yeni şifre ile giriş
- [ ] Profil: ad/telefon güncelleniyor; çıkış yapınca giriş ekranına dönülüyor
- [ ] Uçak modunda üstte "İnternet bağlantısı yok" bandı çıkıyor
- [ ] `profiles.is_active = false` yapılan kullanıcı "Hesabınız pasif" ekranını görüyor

### Daire / sakin yönetimi test checklist'i (manuel)

- [ ] Yönetici → Daireler: apartman bilgisi yokken "önce apartman bilgilerini girin" uyarısı; IBAN hatalıysa Türkçe hata
- [ ] Apartman bilgileri kaydedilince daire ekleme açılıyor; aynı blok+kapı ikinci kez eklenemiyor
- [ ] Daire ekle / düzenle / pasife al; liste aramada ad, tip, sakin adı bulunuyor
- [ ] Yeni kayıt olan kullanıcı Kullanıcılar'da "Daire bekliyor" rozetiyle görünüyor; daireye sakin/malik atanınca rozet kalkıyor
- [ ] Bir kullanıcı birden fazla daireye atanabiliyor; aynı daireye ikinci kez atanamıyor
- [ ] Sakin "Pasife al" yapılınca o kullanıcı girişte o dairenin verisini göremiyor; "Aktif et" ile geri geliyor
- [ ] Kullanıcıyı teknisyen/yönetici yapma onay penceresi çıkıyor; kendi rolünü değiştiremiyor; son yönetici pasife alınamıyor
- [ ] Sakin hesabıyla yönetici ekranlarına ve verilerine erişilemiyor

### Aidat ve ödeme test checklist'i (manuel)

- [ ] Yönetici: Mali → Aidat tanımla → dönem ve son ödeme tarihi → tüm aktif dairelere borç oluşuyor, sakinlere bildirim gidiyor; aynı dönem ikinci kez oluşturulamıyor
- [ ] Sakin ana ekranı "Bu ay ne kadar ödeyeceğim?" tutarını gösteriyor; sakin yalnızca kendi dairesinin borcunu görüyor
- [ ] Sakin: Aidat detayı → IBAN kopyalama → Ödeme bildir → dekont fotoğrafı/PDF yüklenirken ilerleme çubuğu görünüyor
- [ ] Borç "Ödeme Bildirildi" oluyor; aynı borca ikinci bildirim engelleniyor; kalan tutardan fazla girilemiyor
- [ ] Yönetici bildirim alıyor → dekontu görüntüleyip onaylıyor: borç "Onaylandı", makbuz no (MKB-YYYY-NNNNNN) üretiliyor, gelir kaydı oluşuyor, sakin bildirim alıyor
- [ ] Reddetme gerekçesiz yapılamıyor; red sonrası borç "Bekliyor"a dönüyor, sakin gerekçeyi görüyor ve yeniden bildirebiliyor
- [ ] Kısmi ödeme onayında borç açık kalıyor, kalan tutar azalıyor
- [ ] Gecikme faizi açıkken vadesi geçen borçta faiz görünüyor, kapalıyken görünmüyor; vadesi geçen borç "Gecikti"
- [ ] Ödeme geçmişi tarih sırasıyla listeleniyor; başka sakinin ödeme/dekontu görünmüyor

### Gider / gelir test checklist'i (manuel)

- [ ] Gider ekle (kategori, tutar, tarih, fatura) → Gelir–gider listesinde ayın özeti ve kayıtlar doğru
- [ ] Gider detayından "Eşit dağıt": aktif daire sayısına bölünüyor, kuruş farkı ilk daireye ekleniyor, ikinci kez dağıtılamıyor, sakinlere borç ve bildirim düşüyor
- [ ] Elle gelir ekle/sil; ödeme onayından gelen gelirler silinemiyor
- [ ] Sakin hesabı gider/gelir verisine erişemiyor

### Arıza test checklist'i (manuel)

- [ ] Sakin fotoğraflı arıza açıyor (yükleme ilerlemesi görünüyor); yönetici bildirim alıyor
- [ ] Yönetici teknisyen atıyor → sakin ve teknisyen bildirim alıyor; teknisyen yalnızca atanan arızayı görüyor
- [ ] Teknisyen İşlemde → Tamamlandı yapıyor, not ve fotoğraf ekliyor; sakin her adımda bildirim alıyor ve geçmişi görüyor
- [ ] Sakin yorum yazıyor; sakin yalnızca açık/atanmış talebini iptal edebiliyor; tamamlanan talep yeniden açılamıyor

### Duyuru, bildirim ve rapor test checklist'i (manuel)

- [ ] Yönetici duyuru yayınlıyor; sakinler listede/detayda görüyor; **acil** duyuruda cihaza push düşüyor (development build + Edge Function)
- [ ] Bildirim ekranında okunmamışlar işaretli; dokununca ilgili ekran açılıyor; "Tümünü okundu say" çalışıyor
- [ ] Raporlar: tahsilat oranı (ay değişince güncelleniyor), açık bakiyeli daireler, aylık gelir–gider tablosu, arıza durum dağılımı
- [ ] Uçak modunda çevrimdışı bandı ve her listede "Tekrar dene" hata durumu görünüyor

## TODO (production öncesi)

- [ ] Oturum token'larını şifreli saklama (şu an AsyncStorage)
- [ ] `supabase gen types typescript` ile otomatik DB tipleri (şu an elle yazılmış domain tipleri)
- [ ] `send-push` Edge Function'ı ve DB webhook'unu gerçek projede devreye alıp uçtan uca doğrulama (kod hazır, dağıtılmadı)
- [ ] Bildirim listesi için Supabase Realtime (şu an 30 sn'de bir yenileme)
- [ ] PostgREST iç içe `select` sorgularının (units/payments/maintenance ilişkileri) gerçek projede doğrulanması
- [ ] Dekont/fotoğraf yükleme akışının (XHR + Storage REST) gerçek cihazda doğrulanması
- [ ] Ödeme için tarih seçici (şu an GG.AA.YYYY metin girişi)
- [ ] Zamanlanmış duyurular için bildirim (`published_at` gelecekte)
- [ ] Yöneticinin kullanıcı davet etmesi (service role gerektirir → Edge Function)
- [ ] Yönetici adına nakit/elden ödeme kaydı
- [ ] Gecikme faizi için günlük/bileşik seçenekleri
- [ ] Gerçek Supabase üzerinde uçtan uca testler (Maestro/Detox)
