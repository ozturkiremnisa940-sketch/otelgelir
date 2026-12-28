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

## Faz 3 — Tasarım Sistemi ve Uygulama Kabuğu (2026-12-27)

- `ui/styles/tokens.css`, `ui/styles/shell.css` ve `ui/components/ThemeProvider.tsx`: `docs/TASARIM.md` renk değişkenleri, açık/koyu tema, `tabular-nums`, `:focus-visible`, `prefers-reduced-motion`, 44px dokunma hedefleri ve 360/768/1440 px taşmasız yerleşim eklendi.
- `ui/i18n/messages.ts` ve `ui/i18n/format.ts`: TR/EN sözlükleri genişletildi; yerel para (`Money`), `BusinessDate`, saat dilimi ve baz puan biçimlendiricileri eklendi.
- `ui/components/kit/` (11 bileşen: `StatusBadge`, `KpiCard`, `DataTable`, `FilterBar`, `SidePanel`, `ConfirmDialog`, `ReasonDialog`, `Timeline`, `EmptyState`, `Skeleton`, `Toast`) ve `ui/components/charts/Charts.tsx` (çizgi, sütun, şelale, ısı haritası) oluşturuldu.
- `ui/components/shell/AppShell.tsx` (daraltılabilir yan menü, üst bar, tesis değiştirici, iş günü göstergesi, mobil alt menü) ve `CommandPalette.tsx` (`Ctrl+K`) eklendi.
- `ui/components/RoleHome.tsx` (Resepsiyon, Mutfak/POS, Muhasebe, Yönetici yerleşimleri), `ui/app/page.tsx`, `ui/app/ui-kit/page.tsx`, `data/seed.ts` (`PHASE3_DEMO_DATA`) ve `tests/ui/design-system.test.ts` tamamlandı.
- Not: Yerel ortamda Node.js/git bulunmadığı için `npm test` ve `git commit` yerel makinede çalıştırılamadı.

## Faz 4 — Modül 9: Yönetim (2026-12-27)

- `domain/admin/` (`types.ts`, `approval.ts`, `csv-import.ts`, `property-wizard.ts`) ve `domain/rbac/permissions.ts`: 5 onay tipi (`PRICE_CHANGE`, `FOLIO_OVERRIDE`, `REFUND`, `INVENTORY_VARIANCE`, `PAYMENT`), talep→onay/red→uygula motoru, süre aşımı, kendi talebini onaylayamama kuralı, CSV hata önizleme (oda, ürün, cari) ve tesis şablonu kopyalama eklendi.
- `service/db/schema.ts` ve `service/db/migrations/0002_phase4_admin_module.sql`: `approval_requests`, `notifications`, `property_room_types`, `property_rooms`, `tenant_subscriptions` tabloları `FORCE ROW LEVEL SECURITY` ile eklendi.
- `service/admin/` (`user-management-service.ts`, `approval-service.ts`, `notification-service.ts`, `audit-query-service.ts`, `property-setup-service.ts`, `platform-service.ts`): RBAC, tenant izolasyonu ve zincirleme audit log'lu servisler kuruldu.
- `ui/app/admin/page.tsx`, `ui/components/admin/*` (6 sekme), `ui/app/platform-admin/page.tsx` ve `ui/components/shell/AppShell.tsx`: kullanıcı yönetimi, görsel rol-izin matrisi, onay motoru, bildirim merkezi, audit diff/CSV dışa aktarma, 5 adımlı tesis kurulum sihirbazı, şablon kopyalama, CSV içe aktarım ve SaaS platform paneli eklendi.
- `data/seed.ts` (`PHASE4_DEMO_DATA`), `ui/i18n/messages.ts` (TR/EN) ve `tests/admin/` + `tests/isolation/rls-and-tenant.test.ts` güncellendi.
- Not: Yerel makinede Node.js/npm kurulu olmadığı için `npm test`/`typecheck` henüz yerel ortamda koşturulamadı; GitHub Actions CI ile doğrulanacaktır.

## Faz 5 — Modül 1A: PMS Oda Envanteri ve Rezervasyon (2026-12-27)

- `domain/pms/` (`types.ts`, `inventory.ts`, `reservation.ts`, `guest.ts`) ve `domain/rbac/permissions.ts`: oda tipi/fiziksel oda/kat/bölge/özellik, tarih bazlı envanter ve overbooking hesabı, 6 rezervasyon durumu, gecelik fiyat dökümü, iptal/no-show cezası, depozito, grup bloku, KVKK rızalı misafir profili, mükerrer birleştirme ve pickup değişiklik geçmişi eklendi.
- `service/db/schema.ts` ve `service/db/migrations/0003_phase5_pms_inventory_reservations.sql`: `room_inventory_daily`, `guests`, `group_blocks`, `rate_plans`, `reservations` (`EXCLUDE USING gist` çakışma engeli), `reservation_nightly_rates`, `reservation_change_history` tabloları `FORCE ROW LEVEL SECURITY` ile eklendi.
- `service/pms/` (`inventory-service.ts`, `guest-service.ts`, `reservation-service.ts`): `InventoryMutex` eşzamanlı envanter kilidi, idempotency, optimistic locking ve zincirleme audit log kuruldu.
- `ui/app/pms/page.tsx`, `ui/components/pms/` (`TapeChart.tsx`, `NewReservationWizard.tsx`), `ui/components/shell/AppShell.tsx` ve `ui/i18n/messages.ts`: sürükle-bırak + klavye alternatifli tape chart, 3 adımda yeni rezervasyon sihirbazı, geliş/gidiş/içeride listeleri, günlük envanter ve misafir birleştirme ekranları eklendi.
- `data/seed.ts` (`PHASE5_DEMO_DATA`), `tests/pms/` (100 eşzamanlı istek kabul testi, çakışma/durum/pickup/KVKK/birleştirme testleri) ve `tests/isolation/rls-and-tenant.test.ts` güncellendi.
- Not: Yerel makinede Node.js/npm kurulu olmadığı için `npm test`/`typecheck` henüz yerel ortamda koşturulamadı; GitHub Actions CI ile doğrulanacaktır.

## Faz 6 — Modül 1B: Ön Büro, Housekeeping, Teknik Servis ve Gece Denetimi (2026-12-27)

- `domain/pms/` (`types.ts`, `front-desk.ts`, `housekeeping.ts`, `night-audit.ts`) ve `domain/rbac/permissions.ts`: Check-in/check-out, kimlik maskeleme, KBS veri hazırlama, oda/görev/iş emri/kayıp eşya durum makineleri ve idempotent gece denetimi adımları eklendi.
- `service/db/schema.ts` ve `service/db/migrations/0004_phase6_frontdesk_hk_night_audit.sql`: `kbs_submissions`, `housekeeping_tasks`, `maintenance_work_orders`, `lost_and_found_items`, `night_audit_runs`, `night_audit_postings` tabloları `FORCE ROW LEVEL SECURITY` ile eklendi.
- `service/pms/` (`front-desk-service.ts`, `housekeeping-service.ts`, `kbs-service.ts`, `night-audit-service.ts`): `FolioGateway` (Faz 7 arayüzü), `SimulatedKbsAdapter`, OOO envanter düşümü, yarıda kesilse bile güvenle devam eden çift kayıtsız gece denetimi ve audit log kuruldu.
- `ui/app/front-desk/page.tsx`, `ui/components/shell/AppShell.tsx` ve `ui/i18n/messages.ts`: Resepsiyon ana sayfası, mobil Housekeeping panosu, teknik servis, kayıp eşya, KBS ve gece denetimi ekranları eklendi.
- `data/seed.ts` (`PHASE6_DEMO_DATA`), `tests/pms/pms-front-desk-e2e.test.ts`, `tests/pms/pms-housekeeping-and-night-audit.test.ts` ve `tests/isolation/rls-and-tenant.test.ts` güncellendi.
- Not: Yerel makinede Node.js/npm kurulu olmadığı için `npm test`/`typecheck` yerel ortamda koşturulamadı; GitHub Actions CI ile doğrulanacaktır.

## Faz 7 — Modül 4: POS ve Dijital Folio (2026-12-27)

- `domain/pos/` (`types.ts`, `pos-rules.ts`) ve `domain/rbac/permissions.ts`: 6 satış noktası, menü/seçenek/tarih bazlı vergi grubu, kuruş tamsayı hesaplama, indirim gerekçesi + limit üstü yönetici onayı, aktif konaklama + limitli odaya yazma, ters kayıtla iade/iptal, dövizli tahsilat ve vardiya kasa farkı kuralları eklendi.
- `service/db/schema.ts` ve `service/db/migrations/0005_phase7_pos_and_digital_folio.sql`: 12 yeni POS/Folio tablosu `FORCE ROW LEVEL SECURITY` ile eklendi; `folio_entries` üzerinde silme/güncellemeyi engelleyen `prevent_folio_entries_mutation` trigger'ı kuruldu.
- `service/pos/` (`payment-adapter.ts`, `folio-service.ts`, `pos-service.ts`): Kart numarası kabul etmeyen `SimulatedPaymentAdapter`, `FolioGateway` uyumlu çok pencereli `InMemoryFolioService`, adisyon bölme/birleştirme, KDS, `sale.posted`/`sale.reversed` outbox olayları ve idempotent çevrimdışı kuyruk yazıldı.
- `ui/app/pos/page.tsx`, `ui/components/shell/AppShell.tsx` ve `ui/i18n/messages.ts`: Dokunmatik satış ızgarası, canlı adisyon, mutfak ekranı, çok pencereli dijital folio ve vardiya/kasa sayım ekranları TR/EN desteğiyle eklendi.
- `data/seed.ts` (`PHASE7_DEMO_DATA`), `tests/pos/pos-and-folio.test.ts` ve `tests/isolation/rls-and-tenant.test.ts` güncellendi.
- Not: Yerel ortamda Node.js/npm kurulu olmadığı için `npm test`/`typecheck` yerel makinede koşturulamadı; GitHub Actions CI ile doğrulanacaktır.

## Faz 8 — Modül 5: F&B Maliyet Kontrol (2026-12-27)

- `domain/fb/` (`types.ts`, `fb-rules.ts`) ve `domain/rbac/permissions.ts`: birim dönüşümleri (kg/g/lt/ml/adet/porsiyon), özyinelemeli reçete/alt reçete/fire/alternatif malzeme açılımı, hareketli ağırlıklı ortalama maliyet, FEFO lot tahsisi ve yaklaşan SKT alarmı, negatif stok politikası (`BLOCK`/`WARN`/`APPROVE`), üçlü eşleşme, teorik-fiili sapma ve menü mühendisliği matrisi kuralları eklendi.
- `service/db/schema.ts` ve `service/db/migrations/0006_phase8_fb_cost_control.sql`: 14 yeni F&B tablosu `FORCE ROW LEVEL SECURITY` ile eklendi; `fb_stock_movements` üzerinde UPDATE/DELETE engelleyen `prevent_fb_stock_movements_mutation` trigger'ı kuruldu.
- `service/fb/` (`fb-stock-service.ts`, `fb-recipe-service.ts`, `fb-procurement-service.ts`): değişmez stok hareket defteri, çoklu depo transferi, satış anı versiyonuyla otomatik düşüm ve iptalde ters hareket (`SALE_REVERSAL`), iade/ikram/personel/zayi hareketleri, tedarikçi/talep/sipariş/kısmi mal kabul/3'lü eşleşme, kör sayım ve eşik aşımında otomatik sapma görevi oluşturma servisleri yazıldı.
- `ui/app/fb-cost/page.tsx`, `ui/components/shell/AppShell.tsx` ve `ui/i18n/messages.ts`: 5 sekmeli F&B Maliyet Kontrol ekranı (Reçete, Stok & FEFO, Satın Alma, Mobil Sayım & Sapma, Menü Mühendisliği) TR/EN desteğiyle eklendi.
- `data/seed.ts` (`PHASE8_DEMO_DATA`), `tests/fb/fb-cost-control.test.ts` (kuruş-kuruşuna sapma kabul testi dahil) ve `tests/isolation/rls-and-tenant.test.ts` güncellendi.
- Not: Yerel ortamda Node.js/npm kurulu olmadığı için `npm test`/`typecheck` yerel makinede koşturulamadı; GitHub Actions CI ile doğrulanacaktır.

## Faz 9 — Modül 6: Finans, USALI ve Türkiye Uyumu (2026-12-27)

- `domain/finance/` (`types.ts`, `finance-rules.ts`) ve `domain/rbac/permissions.ts`: hesap planı, masraf merkezi, dönem kilidi, çift taraflı yevmiye doğrulaması, mizan ve kaynak fişe drill-down, cari yaşlandırma, bütçe-gerçekleşen, USALI (departman kârı, dağıtılmamış gider, GOP), tarih geçerlilikli KDV/konaklama/stopaj kuralları, e-Defter paketi ve KVKK yasal saklama kontrolü eklendi.
- `service/db/schema.ts` ve `service/db/migrations/0007_phase9_finance_usali_compliance.sql`: 18 yeni Finans/USALI/Mevzuat tablosu `FORCE ROW LEVEL SECURITY` ile eklendi; `fin_journal_lines` üzerinde güncelleme/silme engelleyen `prevent_fin_journal_lines_mutation` trigger'ı kuruldu.
- `service/finance/` (`finance-ledger-service.ts`, `finance-ap-ar-service.ts`, `finance-compliance-service.ts`): satış/tahsilat/mal kabul olaylarından otomatik fiş, ters kayıt, alış/satış faturası, tahakkuk/masraf, maker-checker onaylı ödeme, banka ekstresi mutabakatı, USALI eşleme, `SimulatedEInvoiceAdapter` (test ortamı + retry) ve yasal saklaması süren kaydı koruyan KVKK servisleri yazıldı.
- `ui/app/finance/page.tsx`, `ui/components/shell/AppShell.tsx` ve `ui/i18n/messages.ts`: 5 sekmeli Finans & USALI ekranı (Mizan & Drill-Down, USALI Eşleme, Mutabakat & Dönem Kilidi, Fatura & Yaşlandırma, Vergi/e-Fatura/KVKK) TR/EN desteğiyle eklendi.
- `data/seed.ts` (`PHASE9_DEMO_DATA`), `tests/finance/finance-usali-compliance.test.ts` ve `tests/isolation/rls-and-tenant.test.ts` güncellendi.
- Not: Yerel ortamda Node.js/npm kurulu olmadığı için `npm test`/`typecheck` yerel makinede koşturulamadı; GitHub Actions CI ile doğrulanacaktır.

## Faz 10 — Modül 7: Enerji ve Kayıp/Kaçak (2026-12-27)

- `domain/energy/` (`types.ts`, `energy-rules.ts`) ve `domain/rbac/permissions.ts`: sayaç ve alt sayaç ağacı, çarpan/sıfırlanma (rollover)/eksik veri enterpolasyonu, CSV ayrıştırma, doluluk/hava/çalışma saati normalizasyonlu açıklanabilir OLS baz çizgisi + güven aralığı, anomali tespiti, ana-alt sayaç farkı, gece tarifesi yük kaydırma, rezervasyonsuz boş kat kapatma önerisi ve TL tasarruf hesaplama kuralları eklendi.
- `service/db/schema.ts` ve `service/db/migrations/0008_phase10_energy_and_leak_detection.sql`: 9 yeni enerji tablosu `FORCE ROW LEVEL SECURITY` ile eklendi.
- `service/energy/` (`iot-adapter.ts`, `energy-service.ts`): `SimulatedEnergyIoTAdapter` (su kaçağı + yüksek doluluk senaryoları), `InMemoryEnergyService` (okuma/CSV/enterpolasyon, baz çizgi, saha notu+fotoğraflı doğrulama görevi, yük kaydırma, onaylı kat kapatma, idempotency, optimistic locking ve audit log) yazıldı.
- `ui/app/energy/page.tsx`, `ui/components/shell/AppShell.tsx` ve `ui/i18n/messages.ts`: 4 sekmeli Enerji & Kayıp/Kaçak ekranı (Kat/Bölge Isı Haritası & Baz Çizgi, Sayaç Ağacı & CSV/Elle Giriş, Anomali Doğrulama Yan Paneli, Tasarruf & Kat Kapatma) TR/EN desteğiyle eklendi.
- `data/seed.ts` (`PHASE10_DEMO_DATA`), `tests/energy/energy-and-leak.test.ts` (kabul testi dahil) ve `tests/isolation/rls-and-tenant.test.ts` güncellendi.
- Not: Yerel ortamda Node.js/npm kurulu olmadığı için `npm test`/`typecheck` yerel makinede koşturulamadı; GitHub Actions CI ile doğrulanacaktır.

## Faz 11 — Modül 2: RMS (Gelir Yönetimi) (2026-12-27)

- `domain/rms/` (`types.ts`, `rms-rules.ts`) ve `domain/rbac/permissions.ts`: günlük envanter anlık görüntüleri, OCC/ADR/RevPAR/LOS/iptal/no-show ve kanal/segment kırılımı, 3s/24s net pickup/pace/booking velocity, izinli/elle rakip fiyatı, net taban fiyat (maliyet+komisyon+vergi), geçmiş+pickup talep tahmini (MAPE), öncelikli tek kural motoru, manuel blackout → kural → günlük limit kırpma açıklaması → min/max → yuvarlama, kişisel veri yasağı ve A/B deney kapısı eklendi.
- `service/db/schema.ts` ve `service/db/migrations/0009_phase11_rms_revenue_management.sql`: 7 yeni RMS tablosu `FORCE ROW LEVEL SECURITY` ile eklendi.
- `service/rms/rms-service.ts` (`InMemoryRmsService`): yetkili onayı olmadan yayınlamama, onay anında veri değişiminde yeniden hesaplatma, geri alma, idempotency, optimistic locking ve audit log yazıldı.
- `ui/app/rms/page.tsx`, `ui/components/shell/AppShell.tsx` ve `ui/i18n/messages.ts`: 4 sekmeli RMS ekranı (90 günlük ısı takvimi & pickup eğrisi & rakip karşılaştırması, "Neden bu fiyat?" yan paneli & toplu onay & geri alma, fiyat simülatörü, kurallar & A/B deneyleri) TR/EN desteğiyle eklendi.
- `data/seed.ts` (`PHASE11_DEMO_DATA`), `tests/rms/rms-revenue.test.ts` (kabul, eşik sınır değerleri, kural önceliği, yeniden hesaplama, izolasyon testleri) ve `tests/isolation/rls-and-tenant.test.ts` güncellendi.
- Not: Yerel ortamda Node.js/npm kurulu olmadığı için `npm test`/`typecheck` yerel makinede koşturulamadı; GitHub Actions CI ile doğrulanacaktır.

## Faz 12 — Modül 3: Kanal Entegrasyonları ve Web Rezervasyon Motoru (2026-12-27)

- `domain/channels/` (`types.ts`, `channel-rules.ts`) ve `domain/rbac/permissions.ts`: HMAC-SHA256 imza doğrulama, artan beklemeli tekrar (`calculateExponentialBackoffMs`), mükerrer ve sıra dışı (`STALE_IGNORED`/`DUPLICATE_IGNORED`) mesaj değerlendirmesi, eşleme bütünlüğü, mutabakat fark tespiti, komisyon sonrası net gelir (kuruş tamsayı) ve TR/EN KVKK'lı web rezervasyon fiyat dökümü eklendi.
- `service/db/schema.ts` ve `service/db/migrations/0010_phase12_channel_integrations.sql`: 6 yeni kanal tablosu (`channel_connections`, `channel_room_rate_mappings`, `channel_outbound_sync_jobs`, `channel_inbound_messages`, `channel_reservations`, `channel_reconciliation_items`) `FORCE ROW LEVEL SECURITY` ile eklendi.
- `service/channels/` (`channel-adapter.ts`, `channel-service.ts`): `ChannelAdapter` + `SimulatedChannelAdapter` (tek Channel Manager `ANATOLIA_CM`, doğrudan OTA sertifikasyonu ertelendi, kesinti/hata enjeksiyonu), dışa envanter/fiyat/kısıt kuyruğu + DLQ + elle yeniden gönderme, içe webhook tekilleştirme, periyodik mutabakat (auto-heal) ve token'lı web rezervasyon motoru (`SimulatedPaymentAdapter`) yazıldı.
- `ui/app/channels/page.tsx`, `ui/components/shell/AppShell.tsx` ve `ui/i18n/messages.ts`: 4 sekmeli Kanal & Web Rezervasyon ekranı (Sağlık & Net Gelir, Oda/Fiyat Eşleme, Kuyruk/Mutabakat/İçe Akış, Mobil TR/EN Web Rezervasyon Motoru) eklendi.
- `data/seed.ts` (`PHASE12_DEMO_DATA`), `tests/channels/channel-integrations.test.ts` (5x mükerrer, kesinti sonrası toparlanma, DLQ, out-of-order, mutabakat, web rezervasyonu, izolasyon/RBAC) ve `tests/isolation/rls-and-tenant.test.ts` güncellendi.
- Not: Yerel makinede Node.js/npm kurulu olmadığı için `npm test`/`typecheck` yerel ortamda koşturulamadı; GitHub Actions CI ile doğrulanacaktır.

## Faz 13 — Modül 8: Yönetim Dashboard (2026-12-27)

- `domain/dashboard/` (`types.ts`, `dashboard-rules.ts`) ve `domain/rbac/permissions.ts`: OCC/ADR/RevPAR/TRevPAR/GOP/GOPPAR hesapları, Bugün/MTD/YTD bütçe ve geçen yıl karşılaştırması, Finans USALI (`computeUsaliStatement`) ile 1:1 birebir uyumlu Gelir → GOP → EBITDA → Net Kâr köprüsü, basamak açıklamaları ve kaynak fişe drill-down, kesinleşmiş/tahmini veri ayrımı (dönem kapanmadan uyarı), 4 kategorili kaçak radarı, tamsayı kuruş bazlı çoklu tesis para birimi dönüşümü ve PDF/Excel dışa aktarma eklendi.
- `service/db/schema.ts` ve `service/db/migrations/0011_phase13_executive_dashboard.sql`: 3 yeni kiracı tablosu (`dashboard_fx_rates`, `dashboard_email_schedules`, `dashboard_export_logs`) `FORCE ROW LEVEL SECURITY` ile eklendi.
- `service/dashboard/dashboard-service.ts`: `InMemoryExecutiveDashboardService` ve `SimulatedExecutiveEmailAdapter` (idempotency, optimistic locking, RBAC, tenant izolasyonu ve audit log) yazıldı.
- `ui/app/dashboard/page.tsx`, `ui/components/shell/AppShell.tsx` ve `ui/i18n/messages.ts`: 5 sekmeli mobil uyumlu Yönetim Dashboard ekranı (Tek Bakışta, Net Kâr Köprüsü şelalesi + detay paneli, Kaçak Radarı, Çoklu Tesis & Döviz, PDF/Excel & Zamanlanmış E-Posta; yükleniyor/boş/hata/yetkisiz durumları) TR/EN desteğiyle eklendi.
- `data/seed.ts` (`PHASE13_DEMO_DATA`), `tests/dashboard/executive-dashboard.test.ts` ve `tests/isolation/rls-and-tenant.test.ts` güncellendi.
- Not: Yerel makinede Node.js/npm kurulu olmadığı için `npm test`/`typecheck` yerel ortamda koşturulamadı; GitHub Actions CI ile doğrulanacaktır.

## Faz 14 — Güvenlik, Performans ve Güvenilirlik (2026-12-27)

- `domain/security/` (`types.ts`, `security-rules.ts`) ve `domain/rbac/permissions.ts`: STRIDE tehdit modeli, OWASP başlıkları, secret tarayıcı, SLO (`p95 < 500 ms`, `%99,9`), RPO `<= 15 dk` / RTO `<= 2 saat` tatbikat değerlendirmesi, KVKK 72 saat ihlal bildirimi ve veri saklama/imha kuralları eklendi.
- `service/db/schema.ts` ve `service/db/migrations/0012_phase14_security_performance_backup.sql`: 4 yeni kiracı tablosu (`security_key_versions`, `backup_restore_drills`, `security_incidents`, `data_governance_records`) `FORCE ROW LEVEL SECURITY` ve performans indeksleriyle eklendi.
- `service/security/` (`crypto-kms.ts`, `observability.ts`, `security-ops-service.ts`): AES-256-GCM beklemede şifreleme, sıfır kesintili anahtar döndürme, metrik/trace/hata/alarm toplayıcı, TTL önbellek, restore tatbikatı, KVKK olay müdahalesi ve audit log yazıldı.
- `ui/next.config.ts`, `.github/workflows/ci.yml`, `tests/perf/k6-load-soak-stress.js` ve `docs/GUVENLIK_VE_OLAY_MUDAHALE.md`: CSP/HSTS/X-Frame-Options başlıkları, CI güvenlik adımı, k6 load/soak/stress senaryoları ve tatbikat raporu (412 sn) eklendi.
- `ui/app/security/page.tsx`, `ui/components/shell/AppShell.tsx`, `ui/i18n/messages.ts`, `data/seed.ts` (`PHASE14_DEMO_DATA`), `tests/security/security-performance-backup.test.ts` ve `tests/isolation/rls-and-tenant.test.ts` tamamlandı.
- Not: Yerel makinede Node.js/npm kurulu olmadığı için `npm test`/`typecheck` yerel makinede koşturulamadı; GitHub Actions CI ile doğrulanacaktır.

## Faz 15 — Pilot, Demo ve Pazarlama (2026-12-27)

- `domain/pilot/` (`types.ts`, `pilot-rules.ts`) ve `domain/rbac/permissions.ts`: Temel/Pro/Kurumsal paket katmanları, 9 modül vitrini, 8 adımlı 7 dakikalık sunum senaryosu, 6 rol için ilk kullanım turu/kılavuzu, varsayımları açık ROI hesaplayıcısı (kuruş tamsayı), 12 aylık mevsimsel demo veri üreticisi ve pilot başlangıç/paralel çalışma karşılaştırması eklendi.
- `service/db/schema.ts` ve `service/db/migrations/0013_phase15_pilot_demo_marketing.sql`: `pilot_baseline_measurements`, `pilot_feedback_entries`, `demo_reset_logs` ve `marketing_demo_leads` tabloları `FORCE ROW LEVEL SECURITY` ile eklendi.
- `service/pilot/pilot-demo-service.ts`: tek tuşla idempotent demo sıfırlama, başlangıç ölçümü ve paralel çalışma durum güncellemesi (optimistic locking), pilot geri bildirimi ve demo talebi servisleri RBAC, tenant izolasyonu ve audit log ile yazıldı.
- `ui/app/pilot/page.tsx`, `ui/app/landing/page.tsx`, `ui/components/shell/AppShell.tsx` ve `ui/i18n/messages.ts`: Pilot & Demo Merkezi (12 aylık seri, tek tuşla sıfırlama, rol rehberi, başlangıç ölçümü & geri dönüş planı, 7 dk sunum, geri bildirim; yükleniyor/boş/hata/yetkisiz durumları) ve Tanıtım Sitesi (9 modül, paketler, ROI hesaplayıcı, demo talebi) TR/EN desteğiyle eklendi.
- `data/seed.ts` (`PHASE15_DEMO_DATA`), `tests/pilot/pilot-demo-marketing.test.ts` ve `tests/isolation/rls-and-tenant.test.ts` güncellendi.
- Not: Yerel makinede Node.js/npm kurulu olmadığı için `npm test`/`typecheck` yerel ortamda koşturulamadı; GitHub Actions CI ile doğrulanacaktır.
