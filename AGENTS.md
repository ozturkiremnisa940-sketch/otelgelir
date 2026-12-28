# Proje Kuralları

### Teknoloji

- Modüler monolit: Next.js (App Router) + TypeScript strict
- PostgreSQL + Row Level Security, Drizzle ORM
- Tailwind + shadcn/ui, TanStack Table/Query, Recharts
- Zod doğrulama, Better Auth (oturum + TOTP MFA)
- İş kuyruğu: pg-boss (ölçek gerekirse Redis/BullMQ)
- Test: Vitest, Playwright, k6
- Paketlerin güncel kararlı sürümünü kullan, sürümleri kilitle

### Klasör yapısı

- `domain/<modül>/`: saf iş kuralları ve tipler
- `service/<modül>/`: API, yetki, veritabanı
- `ui/`: Next.js arayüzü
- `tests/<modül>/`: testler
- `data/`: seed ve demo verisi
- `faz-XX-*/`: yalnızca plan ve notlar, kod konmaz

Modüller birbirinin tablosuna doğrudan yazmaz; servis veya olay (outbox) kullanır.

### Değişmez kurallar

1. Her iş tablosunda `tenant_id`, tesise ait tabloda `property_id` vardır. RLS zorunludur.
2. Yetki her zaman sunucuda kontrol edilir. Buton gizlemek yetki sayılmaz.
3. Para: minor unit (kuruş) tamsayı + para birimi. Float yasak.
4. Zaman: UTC sakla, tesis saat diliminde göster. Otel "iş günü" ayrı alandır.
5. Finans, folio ve stok kayıtları silinmez; ters kayıtla düzeltilir.
6. Kritik yazmalar: idempotency key + `version` (optimistic locking) + audit log.
7. Vergi oranı, yuvarlama ve eşikler koda gömülmez; tesis ayarıdır ve geçerlilik tarihi taşır.
8. Hassas kişisel veri fiyatlamada kullanılmaz. Loglara kişisel veri yazılmaz.
9. Kart numarası saklanmaz; ödeme sağlayıcısının token'ı tutulur.
10. Arayüz metinleri i18n dosyasında (TR varsayılan, EN).
11. Her ekranda yükleniyor, boş, hata ve yetkisiz durumları vardır.
12. Testi olmayan iş kuralı tamamlanmış sayılmaz.
