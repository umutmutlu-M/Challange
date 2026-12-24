# Networking Etkinliği Asistanı

Etkinlik keşfetme, hazırlanma, tanışma notu, takip ve ilişki sürdürme akışı için responsive web uygulaması.

## Hızlı başlangıç (demo modu)

Supabase ortam değişkenleri yoksa uygulama tarayıcıdaki localStorage ile demo modunda çalışır. Hesap, veri ve abonelik yerel olarak simüle edilir; gerçek ödeme veya e-posta gönderilmez.

```bash
# Node 24 (bu makinede ~/.local/node altında kurulu)
export PATH=~/.local/node/bin:$PATH

npm install
npm run dev            # http://localhost:3000
```

## Komutlar

| Komut | Ne yapar |
| --- | --- |
| `npm run dev` | Geliştirme sunucusu |
| `npm run build` | Production derlemesi |
| `npm start -- -p 3100` | Derlenmiş uygulamayı çalıştırır |
| `npm run typecheck` | TypeScript kontrolü |
| `npm run lint` | ESLint (React Compiler kuralları dahil) |
| `npm run test:e2e` | Playwright; masaüstü + mobil akış testleri |
| `npm run db:seed-sql` | `scripts/generate-seed.ts` ile `supabase/seed.sql` üretir |

E2E testleri yerel Google Chrome'u kullanır. Uygulamayı önce derleyip başlat, sonra testleri çalıştır:

```bash
npm run build && npm start -- -p 3100 &
npm run test:e2e
```

Farklı bir adres için `BASE_URL=http://localhost:3000 npm run test:e2e`.

## Gerçek entegrasyonlar için kurulum

Tüm değişkenler `.env.example` dosyasında. Gerçek değerleri `.env.local` içine koy; bu dosya git'e girmez.

### 1. Supabase

1. Yeni bir Supabase projesi oluştur.
2. `supabase/migrations/` altındaki dosyaları sırayla çalıştır (`20261214000000_init.sql`, sonra `20261214010000_event_place_id.sql`). Tablolar, RLS politikaları, `handle_new_user` tetikleyicisi (14 günlük deneme aboneliği), `has_active_access` fonksiyonu ve `avatars` bucket'ı burada.
3. Örnek etkinlikler için `supabase/seed.sql` dosyasını çalıştır. Önce `npm run db:seed-sql` ile yeniden üretebilirsin. Seed verisi kurgusaldır, gerçek etkinlik değildir.
4. Auth ayarlarında Site URL ve redirect URL olarak `NEXT_PUBLIC_APP_URL/auth/callback` ekle.
5. Google OAuth istersen Supabase Auth > Providers altında aç. Uygulamada buton yalnız gerçek modda görünür.
6. `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` ve `SUPABASE_SECRET_KEY` değerlerini gir.
7. Günlük hatırlatma kuyruğu için pg_cron'u aç ve `enqueue_due_notifications()` fonksiyonunu migration dosyasındaki yoruma göre zamanla.

`SUPABASE_SECRET_KEY` yalnız sunucuda kullanılır (webhook, cron, hesap silme). Tarayıcıya asla gitmez.

### 2. Anthropic (AI taslakları)

`ANTHROPIC_API_KEY` yoksa taslaklar şablonla üretilir ve bunu arayüz açıkça söyler. Demo modunda AI'ı açmak için `ALLOW_DEMO_AI=true` gerekir. Notlar yalnız kullanıcı `ai_notes_consent` verdiğinde modele gönderilir.

### 3. Google Maps Platform (mekan önerisi ve harita)

1. Google Cloud projesinde faturalandırmayı aç.
2. **Places API (New)** ve **Maps Static API**'yi etkinleştir.
3. Anahtarı yalnız bu iki API ile sınırla (API restrictions). Anahtar sunucudan kullanılır; tarayıcıya gitmez.
4. `GOOGLE_MAPS_API_KEY` değerini gir. Demo modunda denemek için `ALLOW_DEMO_MAPS=true`.

Etkinlik eklerken "Mekan" alanı Google önerileri gösterir. Öneri seçilirse yalnız **place ID** saklanır (Google buna süresiz izin verir). Koordinat saklanmaz; harita her seferinde place ID'den sunucu üzerinden üretilir. "Google Maps'te aç" bağlantısı anahtarsız Maps URLs kullanır. Servis kapalı veya hatalıysa alan düz metin olarak çalışır.

### 4. Stripe (önce test modu)

1. Test modunda 59 USD / ay fiyatı oluştur ve id'sini `STRIPE_PRICE_ID` olarak gir.
2. Müşteri portalını Stripe Dashboard'da etkinleştir.
3. Webhook uç noktası: `NEXT_PUBLIC_APP_URL/api/billing/webhook`. Olaylar: `customer.subscription.*`, `checkout.session.completed`. Signing secret'ı `STRIPE_WEBHOOK_SECRET` olarak gir.
4. Vergi hesaplaması gerekiyorsa `STRIPE_AUTOMATIC_TAX=true`; önce Stripe'ta vergi ayarlarını tamamla.

Abonelik durumu yalnız webhook ile güncellenir. Webhook imzayı `constructEvent` ile doğrular ve aboneliği Stripe'tan yeniden çeker. Olaylar `billing_events` tablosunda tekilleştirilir.

### 5. Resend (e-posta hatırlatmaları)

`RESEND_API_KEY` ve doğrulanmış bir `EMAIL_FROM` adresi gir. E-posta yalnız kullanıcı bildirim tercihlerinde açıkça izin verdiyse gönderilir.

### 6. Zamanlanmış görev

`/api/cron/reminders` uç noktası `Authorization: Bearer <CRON_SECRET>` ister. Her 15 dakikada bir çağrılmalıdır (pg_cron, Vercel Cron veya başka bir zamanlayıcı). Gönderimler en fazla 3 denemeyle yapılır ve Resend'e `Idempotency-Key` gider.

## Mimari özet

- **Veri katmanı:** tek `DataStore` arayüzü. `LocalStore` (demo) veya `SupabaseStore` (RLS korumalı). Seçim `isSupabaseConfigured` ile yapılır.
- **Sunucu:** `src/app/api/*` route'ları. Supabase, Stripe ve Anthropic istemcileri `src/lib/server/` altında ve `server-only` ile korunur.
- **Eşleştirme:** kural tabanlı; sonuç `güçlü / olası / zayıf` seviyesi ve gerekçelerdir. Yüzde skoru yoktur.
- **Taslaklar:** uygulama mesaj göndermez. Taslak üretir; kullanıcı düzenler, kopyalar ve kendi kanalından gönderir. "Gönderildi" işareti yalnız kullanıcının onayıyla konur.

## Yayına almadan önce

- [ ] Gizlilik politikası ve kullanım koşulları hukuk incelemesinden geçsin.
- [ ] 14 gün deneme ve 59 USD fiyat koşulları Stripe'ta ve uygulamada aynı olsun (`src/lib/constants.ts`, faturalama sayfası).
- [ ] E-posta bağlantılarına tek tıkla abonelikten çıkma eklensin (şu an tercih sayfasından kapatılıyor).
- [ ] Hız sınırı (şu an bellek içi, dakikada 20) paylaşılan bir depoya (ör. Redis veya Supabase tablosu) taşınsın.
- [ ] Hata izleme (Sentry) eklensin.
- [ ] Stripe test modundan canlıya geçiş için webhook ve fiyat id'leri yeniden oluşturulsun.
