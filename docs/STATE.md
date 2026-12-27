# Durum

## Faz 1 — Keşif, Kararlar ve Proje İskeleti (2026-12-27)
- `docs/GLOSSARY.md` ve `docs/URUN_KARARLARI.md` oluşturuldu: KPI formülleri (OCC, ADR, RevPAR, TRevPAR, GOPPAR), ücretsiz/personel/bakım oda etkileri, 60 odalı pilot otel (4 kat, 5 oda tipi, 1 restoran, 2 depo), 6 rol iş akışı ve 7 dış bağımlılık simülatör stratejisi sabitlendi.
- Next.js (App Router + TypeScript strict), ESLint, Prettier, Vitest, Drizzle ORM ve `.github/workflows/ci.yml` iskeleti kuruldu.
- `docker-compose.yml` (PostgreSQL 16), `.env.example`, `.gitignore` ve `docs/ORTAM_VE_MIGRATION.md` (dev/staging/prod ayrımı) eklendi.
- `service/shared/env.ts`, `service/shared/logger.ts`, `service/shared/health.ts`, `/health` ve `/api/health` uç noktaları ile `tests/shared/health.test.ts` yazıldı.
- Not: Makinede Node.js/npm ve Docker kurulu olmadığı için `npm install`, `lint`, `typecheck`, `test` ve `docker compose up` adımları henüz yerel ortamda çalıştırılamadı.

## Faz 2 — Çok Kiracılı Temel, Kimlik, Yetki ve Denetim İzi (2026-12-27)
- `domain/shared/` (`money.ts`, `business-date.ts`, `types.ts`): kuruş (minor unit) tamsayı para birimi ve `BusinessDate` yardımcıları eklendi.
- `domain/rbac/` (`permissions.ts`, `can.ts`): `modül.kaynak.eylem` izinleri, 6 hazır rol şablonu, ABAC koşulları (tutar, departman, vardiya, tesis) ve tek merkezi `can()` / `assertCan()` motoru kuruldu.
- `service/db/` (`schema.ts`, `client.ts`, `migrations/0001_phase2_multitenant_rbac_audit.sql`): `platform_admins` → `tenants` → `properties` → `departments` → `users` → `memberships`, `property_settings`, `audit_logs` (append-only + trigger), `idempotency_keys`, `outbox_events` ve tüm kiracı tablolarında `FORCE ROW LEVEL SECURITY` + `otel_app` (`NOBYPASSRLS`) tanımlandı.
- `service/shared/`, `service/auth/`, `service/audit/`: oturumdan bağlam çözümleyici (`resolveRequestContext`), `withTenantTx` (`SET LOCAL`), TOTP MFA + kurtarma kodları, hız sınırı/kilitleme, PIN ile vardiya cihazı geçişi, zincirleme SHA-256 audit log ve idempotency/optimistic locking yazıldı.
- `data/seed.ts` (2 kiracı, 3 otel), `ui/` (TR/EN i18n, `/login`, `/sessions`, `/platform-admin`, `StateView`) ve `tests/` (Money/BusinessDate, RBAC+ABAC, Auth/Audit/Idempotency, RLS/İzolasyon testleri) eklendi.
- Not: Yerel ortamda Node.js/Docker olmadığı için testler henüz makinede koşturulamadı; GitHub Actions CI ile doğrulanacaktır.

