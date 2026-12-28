# Ortam Ayrımı ve Migration Akışı

## 1. Ortam Ayrımı (`dev`, `staging`, `prod`)

Uygulama `APP_ENV` değişkeni üzerinden üç ayrı çalışma profiline ayrılır (`service/shared/env.ts`):

| Ortam                    | `APP_ENV`     | Veritabanı                | Dış Entegrasyonlar    | Güvenlik Kuralı                                                       |
| ------------------------ | ------------- | ------------------------- | --------------------- | --------------------------------------------------------------------- |
| **Geliştirme (`dev`)**   | `development` | Yerel Docker PostgreSQL   | Simülatör adaptörleri | Varsayılan yerel `.env` izinli                                        |
| **Ön-Yayın (`staging`)** | `staging`     | İzole Staging PostgreSQL  | Sandbox / Simülatör   | `DATABASE_URL` ve güçlü `AUTH_SECRET` zorunlu                         |
| **Üretim (`prod`)**      | `production`  | Yönetilen Prod PostgreSQL | Canlı sağlayıcılar    | `DATABASE_URL` ve güçlü `AUTH_SECRET` zorunlu; kişisel veri loglanmaz |

> Secrets (`.env`, `.env.local`, `.env.production`) `.gitignore` ile engellenmiştir ve asla repoya girmez.

## 2. Veritabanı Migration Akışı (Drizzle ORM)

1. Şema değişiklikleri ilgili modülün `service/<modül>/schema.ts` dosyasında yapılır.
2. Migration SQL dosyası üretilir:
   ```bash
   npm run db:generate
   ```
3. Üretilen migration dosyaları `service/db/migrations/` altında incelenir (RLS politikaları dahil) ve commit edilir.
4. Hedef ortama migration uygulanır:
   ```bash
   npm run db:migrate
   ```
5. Staging ve Prod ortamlarında yalnızca `db:migrate` çalıştırılır; `db:push` kullanılmaz.
