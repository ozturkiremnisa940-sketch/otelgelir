# Otel Yönetim Platformu (OtelOS)

Çok kiracılı (multi-tenant), rol tabanlı erişim kontrollü (RBAC) ve denetim izli (audit log) uçtan uca **Otel Yönetim Platformu**.

## Öne Çıkan Modüller

- **Yönetim Dashboard (`/dashboard`) & Rol Bazlı Ana Ekran (`/`):** Genel müdür kârlılık özeti, net kâr köprüsü, kaçak radarı ve operasyonel roller (`FRONT_DESK`, `POS_CASHIER`, `ACCOUNTANT`, `PROPERTY_MANAGER`) için özelleşmiş görünümler.
- **PMS & Ön Büro (`/pms`, `/front-desk`):** Oda envanteri, rezervasyon takvimi, check-in/check-out, housekeeping ve gece denetimi (night audit).
- **POS & Dijital Folio (`/pos`):** Restoran/bar satışlarının eşzamanlı stok düşümü ve misafir oda folyosuna aktarımı.
- **F&B Maliyet Kontrol (`/fb-cost`):** Reçete, stok sayımı ve eksik ürün / fire sapma alarmları.
- **Finans — USALI & Mevzuat (`/finance`):** USALI uyumlu gelir-gider takibi ve departman bazlı finansal raporlama.
- **RMS — Gelir Yönetimi (`/rms`):** Doluluk bazlı dinamik fiyat önerileri ve açıklanabilir ("Neden bu fiyat?") onay akışı.
- **Kanal Entegrasyonları (`/channels`):** OTA ve dış satış kanallarıyla senkronizasyon ve mutabakat.
- **Enerji & Kayıp-Kaçak (`/energy`):** Tüketim izleme ve olağandışı gece tüketimleri için doğrulama görevleri.
- **Güvenlik, Yönetim & Pilot (`/security`, `/admin`, `/platform-admin`, `/pilot`):** Kiracı izolasyonu, denetim izi (audit log), 12 aylık demo verisi, tek tuşla sıfırlama ve ROI hesaplayıcısı.

## Teknoloji Yığını

- **Arayüz:** Next.js 15, React 19, TypeScript
- **Veritabanı & ORM:** PostgreSQL, Drizzle ORM (`docker-compose.yml`, `drizzle.config.ts`)
- **Test & Kalite:** Vitest (21 test dosyası, 94 test), ESLint, Prettier, TypeScript (`tsc --noEmit`)
- **Mobil:** Capacitor Android (`capacitor.config.ts`, `android/`)

## Mimari Yapı

- `domain/` — Saf iş kuralları, modeller ve doğrulama mantığı
- `service/` — Uygulama servisleri, veritabanı erişimi, denetim kaydı ve iş akışları
- `ui/` — Next.js App Router sayfaları, rol bazlı ana ekran (`RoleHome`), tasarım sistemi bileşenleri, grafikler ve çoklu dil desteği
- `data/` — Başlangıç ve demo verileri (`seed`)
- `tests/` — Birim ve entegrasyon testleri
- `docs/` — Teknik kararlar, tasarım notları ve [Kullanım Kılavuzu](docs/KULLANIM_KILAVUZU.md)

## Kurulum ve Çalıştırma

### 1. Bağımlılıkları Yükleme

```bash
npm install
```

### 2. Veritabanı (İsteğe Bağlı - PostgreSQL)

```bash
docker compose up -d
npm run db:migrate
```

### 3. Geliştirme Sunucusunu Başlatma

```bash
npm run dev
```

Tarayıcıdan `http://localhost:3000` adresini açabilirsiniz. Detaylı ekran ve kullanım adımları için [Kullanım Kılavuzu](docs/KULLANIM_KILAVUZU.md) dosyasına göz atabilirsiniz.

## Doğrulama Komutları

```bash
npm run typecheck   # TypeScript tip kontrolü
npm run lint        # ESLint kod kalitesi kontrolü
npm test            # Vitest test paketi (94 test)
npm run build       # Production derlemesi
```

## Tamamlanan Fazlar

- [x] `faz-01-kesif-ve-proje-iskeleti`
- [x] `faz-02-cok-kiracili-temel-rbac-ve-audit`
- [x] `faz-03-tasarim-sistemi-ve-kabuk`
- [x] `faz-04-yonetim-modulu`
- [x] `faz-05-pms-rezervasyon-ve-envanter`
- [x] `faz-06-pms-onburo-housekeeping-gece-denetimi`
- [x] `faz-07-pos-ve-dijital-folio`
- [x] `faz-08-fb-maliyet-kontrol`
- [x] `faz-09-finans-usali-ve-mevzuat`
- [x] `faz-10-enerji-ve-kayip-kacak`
- [x] `faz-11-rms-gelir-yonetimi`
- [x] `faz-12-kanal-entegrasyonlari`
- [x] `faz-13-yonetim-dashboard`
- [x] `faz-14-guvenlik-performans-ve-yedekleme`
- [x] `faz-15-pilot-demo-ve-pazarlama`
