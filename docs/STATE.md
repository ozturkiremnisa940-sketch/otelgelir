# Durum

## Faz 1 — Keşif, Kararlar ve Proje İskeleti (2026-12-27)
- `docs/GLOSSARY.md` ve `docs/URUN_KARARLARI.md` oluşturuldu: KPI formülleri (OCC, ADR, RevPAR, TRevPAR, GOPPAR), ücretsiz/personel/bakım oda etkileri, 60 odalı pilot otel (4 kat, 5 oda tipi, 1 restoran, 2 depo), 6 rol iş akışı ve 7 dış bağımlılık simülatör stratejisi sabitlendi.
- Next.js (App Router + TypeScript strict), ESLint, Prettier, Vitest, Drizzle ORM ve `.github/workflows/ci.yml` iskeleti kuruldu.
- `docker-compose.yml` (PostgreSQL 16), `.env.example`, `.gitignore` ve `docs/ORTAM_VE_MIGRATION.md` (dev/staging/prod ayrımı) eklendi.
- `service/shared/env.ts`, `service/shared/logger.ts`, `service/shared/health.ts`, `/health` ve `/api/health` uç noktaları ile `tests/shared/health.test.ts` yazıldı.
- Not: Makinede Node.js/npm ve Docker kurulu olmadığı için `npm install`, `lint`, `typecheck`, `test` ve `docker compose up` adımları henüz yerel ortamda çalıştırılamadı.

