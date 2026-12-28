# Otel Yönetim Platformu

Çok kiracılı (multi-tenant), rol tabanlı erişim kontrollü (RBAC) ve denetim izli (audit log) uçtan uca **Otel Yönetim Platformu**.

## Teknoloji Yığını

- **Arayüz:** Next.js 15, React 19, TypeScript
- **Veritabanı & ORM:** PostgreSQL, Drizzle ORM (`docker-compose.yml`, `drizzle.config.ts`)
- **Test & Kalite:** Vitest, ESLint, Prettier, TypeScript (`tsc --noEmit`)
- **Mobil:** Capacitor Android (`capacitor.config.ts`, `android/`)

## Mimari Yapı

- `domain/`: Saf iş kuralları, modeller ve doğrulama mantığı (PMS, POS, F&B, Finans, Enerji, RMS, Kanallar, RBAC, Güvenlik)
- `service/`: Uygulama servisleri, veritabanı erişimi, denetim kaydı ve iş akışları
- `ui/`: Next.js App Router sayfaları, rol bazlı ana ekran (`RoleHome`), tasarım sistemi bileşenleri, grafikler ve çoklu dil desteği
- `data/`: Başlangıç ve demo verileri (`seed`)
- `tests/`: Birim ve entegrasyon testleri (21 test dosyası, 94 test)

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

Tarayıcıdan `http://localhost:3000` adresini açabilirsiniz.

## Doğrulama Komutları

```bash
npm run typecheck   # TypeScript tip kontrolü
npm run lint        # ESLint kod kalitesi kontrolü
npm test            # Vitest test paketi (94 test)
npm run build       # Production derlemesi
```

## Tamamlanan Fazlar

- [x] faz-01-kesif-ve-proje-iskeleti
- [x] faz-02-cok-kiracili-temel-rbac-ve-audit
- [x] faz-03-tasarim-sistemi-ve-kabuk
- [x] faz-04-yonetim-modulu
- [x] faz-05-pms-rezervasyon-ve-envanter
- [x] faz-06-pms-onburo-housekeeping-gece-denetimi
- [x] faz-07-pos-ve-dijital-folio
- [x] faz-08-fb-maliyet-kontrol
- [x] faz-09-finans-usali-ve-mevzuat
- [x] faz-10-enerji-ve-kayip-kacak
- [x] faz-11-rms-gelir-yonetimi
- [x] faz-12-kanal-entegrasyonlari
- [x] faz-13-yonetim-dashboard
- [x] faz-14-guvenlik-performans-ve-yedekleme
- [x] faz-15-pilot-demo-ve-pazarlama
