# Kararlar

Tarih, karar, gerekçe.

## 2026-12-27 — Faz 1 Temel Kararlar
- **KPI ve Özel Oda Kuralı:** `Comp` (ücretsiz) odalar satılabilir envanterde tutulup satılan oda sayımından hariç bırakılır; `House Use` (personel) ve `OOO` (bakım) odaları satılabilir envanterden düşülür. Gerekçe: USALI uyumlu ADR ve RevPAR doğruluğunu korumak.
- **Para ve Zaman Standardı:** Tüm parasal alanlar minor unit (kuruş) tam sayı, zamanlar UTC olarak saklanır; tesis saat dilimi ve otel iş günü (business date) ayrı tutulur.
- **Dış Bağımlılık Stratejisi:** Channel manager, OTA, e-Fatura, sanal POS, KBS, sayaç ve hava verisi için port/adaptör arayüzü tanımlanır; canlı erişim olmayan ortamlarda deterministik simülatör adaptörü kullanılır.
- **Ortam ve Migration Ayrımı:** `APP_ENV` (`development`, `staging`, `production`) Zod ile doğrulanır; şema değişiklikleri Drizzle ORM migration dosyaları üzerinden yönetilir.
- **Yapılandırılmış Log ve PII:** `pino` ile JSON formatında log üretilir; kişisel veri ve gizli anahtar alanları otomatik maskelenir.

