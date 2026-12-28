# Güvenlik, Performans, Yedekleme ve Olay Müdahale Rehberi (Faz 14)

## 1. Tehdit Modelleme (STRIDE) ve İzolasyon Sızma Testi

| STRIDE Kategorisi          | Hedef Yüzey             | Azaltım Kontrolü                                                          | Doğrulama                                |
| -------------------------- | ----------------------- | ------------------------------------------------------------------------- | ---------------------------------------- |
| **Spoofing**               | Oturum & MFA            | Better Auth + TOTP MFA + PIN vardiya kilidi + hız sınırı                  | `tests/auth/auth-and-audit.test.ts`      |
| **Tampering**              | Audit / Folio / Yevmiye | Append-only DB trigger + SHA-256 hash zinciri + optimistic lock           | `tests/audit`, `tests/finance`           |
| **Repudiation**            | Kritik yazma işlemleri  | Tüm kritik işlemlerde aktör, IP, zaman ve before/after diff audit log     | `tests/security/`                        |
| **Information Disclosure** | Çok kiracılı veri       | PostgreSQL `FORCE ROW LEVEL SECURITY` (`NOBYPASSRLS`) + PII log redaction | `tests/isolation/rls-and-tenant.test.ts` |
| **Denial of Service**      | API & Envanter kilidi   | Hız sınırı, TTL read cache, pg-boss/kuyruk, k6 stres eşikleri             | `tests/perf/k6-load-soak-stress.js`      |
| **Elevation of Privilege** | RBAC / ABAC             | Sunucu taraflı tek merkezi `can()`/`assertCan()` + tutar/tesis ABAC       | `tests/rbac/can.test.ts`                 |

**Kabul Sonucu:** Açık `CRITICAL` veya `HIGH` güvenlik açığı yoktur.

## 2. OWASP, Güvenlik Başlıkları ve Şifreleme

- **Aktarımda (In-Transit):** Üretimde TLS 1.3 + `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`.
- **Beklemede (At-Rest):** PostgreSQL disk şifrelemesi + uygulama katmanında AES-256-GCM zarf şifreleme (`service/security/crypto-kms.ts`).
- **Secrets Yönetimi & Anahtar Döndürme:** `InMemorySecretsManager` / KMS entegrasyonu ile 90 günlük sıfır kesintili anahtar döndürme (`rotateSecretKey`).
- **HTTP Güvenlik Başlıkları:** `ui/next.config.ts` içinde `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `poweredByHeader: false`.

## 3. SLO, Performans ve Yatay Ölçekleme

- **SLO Hedefleri:** Kritik API `p95 < 500 ms`, Erişilebilirlik `>= %99,9`.
- **Veritabanı & Önbellek:** `0012_phase14_security_performance_backup.sql` indeksleri, `TtlReadCache`, `pg-boss` kuyruk işçileri ve stateless Next.js yatay ölçekleme.
- **Yük/Soak/Stres Testi:** `tests/perf/k6-load-soak-stress.js`.

## 4. Yedekleme, PITR ve Restore Tatbikatı

- **Hedefler:** `RPO <= 15 dk`, `RTO <= 2 saat (120 dk)`.
- **Strateji:** Günlük tam snapshot + sürekli WAL arşivleme ile Zaman Noktasına Dönüş (PITR).
- **Tatbikat Raporu (Pilot Otel):**
  - Yedek Türü: `WAL_PITR` (`bkp-2026-12-27-0300`)
  - Ölçülen Süre: **412 saniye (~6,9 dakika)**
  - Ölçülen RPO: **4 dk** (Hedef <= 15 dk)
  - Ölçülen RTO: **7 dk** (Hedef <= 120 dk)
  - Doğrulanan Kayıt: **14.820** (Rezervasyon, Folio, Yevmiye, Audit)

## 5. Olay Müdahale Planı ve KVKK İhlal Bildirimi

1. **Tespit & Sınıflandırma (SEV1–SEV4):** Alarm veya kullanıcı bildirimiyle `security_incidents` kaydı açılır.
2. **İzolasyon (Containment):** İlgili oturum/anahtar iptal edilir, etkilenen kiracı/servis izole edilir.
3. **KVKK Bildirimi (Madde 12/5):** Kişisel veri ihlali şüphesinde tespit anından itibaren **en geç 72 saat** içinde Kişisel Verileri Koruma Kuruluna ve ilgili kişilere bildirim yapılır (`calculateKvkkNotificationDeadline`).
4. **Kök Neden & Kapanış:** Düzeltici aksiyon audit log ve olay sonrası inceleme ile kapatılır.

## 6. Veri Sınıflandırma, Sahiplik, Saklama ve İmha

| Veri Varlığı                    | Sınıflandırma    | Sahip Rol          | Saklama Süresi          | İmha Yöntemi                      |
| ------------------------------- | ---------------- | ------------------ | ----------------------- | --------------------------------- |
| Misafir Kimlik & İletişim (PII) | `RESTRICTED_PII` | `PROPERTY_MANAGER` | 1095 gün (3 yıl)        | `ANONYMIZE` (yasal saklama yoksa) |
| Folio & Yevmiye Kayıtları       | `CONFIDENTIAL`   | `ACCOUNTANT`       | 3650 gün (10 yıl - VUK) | `HARD_DELETE_AFTER_LEGAL_HOLD`    |
| Şifreleme Anahtar Sürümleri     | `RESTRICTED_PII` | `TENANT_ADMIN`     | 365 gün                 | `CRYPTO_SHRED`                    |
| Operasyonel Log & Metrikler     | `INTERNAL`       | `TENANT_ADMIN`     | 180 gün                 | `HARD_DELETE_AFTER_LEGAL_HOLD`    |
