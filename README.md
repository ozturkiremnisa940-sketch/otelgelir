<div align="center">

# OtelOS — Uçtan Uca Otel Operasyon ve Gelir Yönetimi Platformu

Çok kiracılı (**multi-tenant**), rol tabanlı erişim kontrollü (**RBAC**) ve denetim izli (**audit log**) kurumsal otel yönetim platformu.

![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)
![React](https://img.shields.io/badge/React-19-149eca?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178c6?logo=typescript)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Drizzle_ORM-4169e1?logo=postgresql)
![Vitest](https://img.shields.io/badge/Tests-94_Passed-22c55e?logo=vitest)
![Android](https://img.shields.io/badge/Mobile-Capacitor_Android-3ddc84?logo=android)

</div>

---

## 1. Proje Özeti ve Çözülen Problem

Otellerde **PMS (Rezervasyon)**, **Ön Büro**, **POS (Restoran/Bar)**, **F&B Maliyet/Stok**, **Enerji**, **Gelir Yönetimi (RMS)** ve **Finans** genellikle birbirinden kopuk yazılımlarda tutulur. Bu kopukluk yüzünden ciro yüksek görünse bile:
- Restoran satışları oda folyosuna ve mutfak stoğuna eşzamanlı yansımaz,
- Mutfak fireleri ve eksik sayımlar geç fark edilir,
- Gece saatlerindeki su/enerji kaçakları gözden kaçar,
- Doluluk artarken dinamik fiyatlandırma fırsatı kaçırılır,
- Departman kârlılığı uluslararası **USALI** standardında tek ekranda izlenemez.

**OtelOS**, tüm bu operasyonları tek bir çok kiracılı platformda birleştirir. Her kritik işlem **denetim izine (audit log)** kaydedilir, her kullanıcı yalnızca kendi otelinin (**tenant**) ve rolünün (**RBAC**) izin verdiği verileri görür.

---

## 2. Öne Çıkan Teknik ve İş Özellikleri

- **Çok Kiracılı İzolasyon (Multi-Tenancy):** Tesis seçici ve servis katmanı kontrolleriyle bir otelin verisi başka bir otele kesinlikle sızmaz (izolasyon testleriyle doğrulanmıştır).
- **Rol Tabanlı Erişim Kontrolü (RBAC) & Denetim İzi:** Ön Büro, POS Kasiyer, Muhasebe ve Otel Müdürü için özelleşmiş ekranlar; kritik işlemlerde gerekçe zorunluluğu (`ReasonDialog`) ve değiştirilemez audit log.
- **Açıklanabilir Gelir Yönetimi (Explainable RMS):** Sistem doluluk bazlı fiyat önerisi ürettiğinde yalnızca yeni fiyatı değil, *"Neden bu fiyat?"* sorusunun gerekçesini de sunar.
- **Kaçak Radarı ve Net Kâr Köprüsü:** F&B stok sapmaları, gece enerji/su tüketim anomalileri ve kanal mutabakat farkları tek bir yönetici radarında toplanır ve net kâra etkisi köprü grafikle gösterilir.
- **USALI ve Türkiye Mevzuatı Uyumu:** USALI departman eşleştirmesi, e-Fatura / e-Arşiv kuyruğu, e-Defter dışa aktarma ve tarih geçerlilikli vergi kuralları.
- **Otomatik CI/CD ve Android APK:** GitHub Actions üzerinde hem tip/lint/test doğrulaması (`.github/workflows/ci.yml`) hem de Capacitor Android APK derlemesi (`.github/workflows/build-apk.yml`) tanımlıdır.

---

## 3. Uçtan Uca Örnek İş Senaryosu (Demo Akışı)

1. **Genel Müdür Ekranı (`/dashboard`):** Yönetici *"Ciro yüksek, peki kâr nerede?"* sorusuyla Net Kâr Köprüsü ve Kaçak Radarı'nı inceler.
2. **Yeni Rezervasyon (`/pms`):** Rezervasyon sihirbazı ile oluşturulan kayıt `TapeChart` takviminde anında görünür.
3. **Dinamik Fiyat Önerisi (`/rms`):** Doluluk arttığında sistem yeni fiyat önerir; yönetici *"Neden bu fiyat?"* gerekçesini okuyup onaylar.
4. **POS → Dijital Folio (`/pos`):** Restoranda yapılan satış **"Odaya Yaz"** ile misafirin oda hesabına aktarılır; stok ve folio bakiyesi aynı anda güncellenir.
5. **Stok Sapma Alarmı (`/fb-cost`):** Sayımda eksik ürün girildiğinde sistem otomatik sapma alarmı üretir.
6. **Enerji Anomalisi (`/energy`):** Gece su/enerji tüketimi normalin üzerine çıktığında teknik ekip için doğrulama görevi açılır.
7. **Finansal Etki (`/finance`):** Tüm departmanların sonucu USALI uyumlu finansal tablolara ve net kâr köprüsüne yansır.
8. **Güvenlik & İzolasyon (`/admin`, `/security`):** Farklı tesis kullanıcısının bu verileri göremediği ve tüm işlemlerin audit log'a işlendiği doğrulanır.

---

## 4. Detaylı Kullanım Kılavuzu

Bu bölüm, platformdaki her ekranı, sekmeyi ve butonun kullanımını adım adım açıklar. *(Ayrı dosya olarak bkz. [docs/KULLANIM_KILAVUZU.md](docs/KULLANIM_KILAVUZU.md))*

### 4.1. Kurulum, Giriş ve Genel Arayüz

```bash
npm install
# İsteğe bağlı PostgreSQL: docker compose up -d && npm run db:migrate
npm run dev
```
Tarayıcıdan `http://localhost:3000` adresini açın.

- **Giriş (`/login`) ve Oturumlar (`/sessions`):** **Şifre** veya **PIN** sekmesini seçerek giriş yapın; açık cihaz ve oturumları `/sessions` sayfasından yönetin.
- **Tesis (Property) Seçici (`AppShell`):** Üst/yan menüden yetkili olduğunuz oteller arasında geçiş yapın.
- **Komut Paleti (`Ctrl + K` / `Cmd + K`):** Klavyeden hızlıca sayfa ve işlem arayın.
- **Menü Daraltma (`«` / `»`), Tema ve Dil:** Sol menüyü daraltın, açık/koyu tema ve dil arasında geçiş yapın.

### 4.2. Rol Bazlı Ana Ekran (`/`)

Üstteki **4 rol sekmesinden** görevinize uygun olanı seçin:
1. **Ön Büro (`FRONT_DESK`):** Günlük giriş/çıkış yapacak misafirler, oda numaraları ve bakiye durumları.
2. **POS Kasiyer (`POS_CASHIER`):** Restoran/bar satış özeti ve açık adisyonlar.
3. **Muhasebe (`ACCOUNTANT`):** Açık bakiyeler, tahsilatlar ve finansal uyarılar.
4. **Otel Müdürü (`PROPERTY_MANAGER`):** Tüm otelin KPI kartları, grafikler ve *"Bugün ilgilenmen gerekenler"* uyarıları.

- Tablodaki bir rezervasyon satırına tıkladığınızda sağdan **Detay Paneli (`SidePanel`)** açılır.
- Kritik işlemlerde açılan **Gerekçe Penceresi (`ReasonDialog`)** üzerinden açıklama girilerek onay verilir.

### 4.3. Modüller ve Adım Adım Kullanım

| Modül | Rota | Nasıl Kullanılır? |
| :--- | :--- | :--- |
| **Yönetim Dashboard** | `/dashboard` | Dönem seçin (günlük/haftalık/aylık), **Net Kâr Köprüsü** ve **Kaçak Radarı** ile kârı eriten riskleri görün; alıcı e-posta (`yonetici@otel.com`) yazıp rapor gönderin veya dışa aktarma önizlemesini alın. |
| **PMS & Envanter** | `/pms` | Takvim (`TapeChart`) üzerinden odaları izleyin; **Yeni Rezervasyon Sihirbazı** ile misafir, tarih ve oda tipi seçip rezervasyon açın; oda tipi bazında **overbooking limiti** belirleyin. |
| **Ön Büro (Front Desk)** | `/front-desk` | Misafir **Check-in / Check-out** yapın; **Housekeeping** sekmesinde **Kat Filtresi** ile oda temizlik durumunu güncelleyin; **Arızalı Oda** seçip başlık yazarak teknik iş emri açın; **Kayıp Eşya** sekmesinde bulunan yer ve eşya adı girerek kayıt oluşturun; **Gece Denetimi** yapın. |
| **POS & Dijital Folio** | `/pos` | **Canlı Adisyon** sekmesinde ürün ekleyin, ödemeyi alın veya **"Odaya Yaz"** ile tutarı doğrudan misafirin oda folyosuna aktarın (stok ve bakiye eşzamanlı güncellenir). **Mutfak** ve **Vardiya** sekmelerinden mutfak takibi ve kasa kapanışı yapın. |
| **F&B Maliyet Kontrol** | `/fb-cost` | **Depo Stokları & FEFO Lot Takibi** ekranında negatif stok politikasını seçin; **Satın Alma & 3'lü Eşleşme** ile irsaliye-fatura kontrolü yapın; sayım ekranında **sayılan miktar** kutusuna gerçek stoğu girerek eksik ürün (sapma) alarmlarını görün. |
| **Finans (USALI)** | `/finance` | **Mizan**, **USALI Eşleştirme**, **Mutabakat** ve **Faturalar** sekmelerini yönetin; **e-Fatura / e-Arşiv Kuyruğu**ndan belge gönderin, **e-Defter** çıktısı alın ve tarih geçerlilikli vergi kurallarını izleyin. |
| **RMS (Gelir Yönetimi)** | `/rms` | Doluluk arttığında üretilen fiyat önerilerini inceleyin, *"Neden bu fiyat?"* gerekçesini okuyup onaylayın veya reddedin; **Simülatör** sekmesinde fiyat senaryolarını test edin. |
| **Kanal Entegrasyonları** | `/channels` | Oda/fiyat **Eşleştirmelerini (Mappings)** yapın, **Push Sync** ile kanallara gönderin, hata kuyruğunu yönetin ve **Web Rezervasyon Motoru**nu test edin. |
| **Enerji & Kayıp-Kaçak** | `/energy` | **Sayaç seçin** ve **Ham sayaç endeksi** girin; gece tüketimi anomalisi oluştuğunda açılan doğrulama görevine bulguyu yazıp (ör. *"Kazan dairesi vanasında sızıntı"*) görevi kapatın. |
| **Yönetim (Admin)** | `/admin` | 6 sekmeden oluşur: **Onay Merkezi**, **Bildirim Merkezi**, **Tesis Kurulum Sihirbazı**, **Rol Matrisi (RBAC)**, **Kullanıcı Yönetimi** ve **Denetim İzi (Audit Log)**. |
| **Güvenlik & Platform** | `/security`, `/platform-admin` | `/security` altında STRIDE tehdit modeli, OWASP başlıkları, anahtar döndürme, SLO, yedekleme/PITR tatbikatları ve KVKK 72 saat olay takibi; `/platform-admin` altında SaaS kiracı plan yönetimi yer alır. |
| **Pilot & Demo** | `/pilot`, `/landing` | 12 aylık demo verisi, **tek tuşla sıfırlama**, kullanım turu, günlük kontrol listesi, pilot öncesi/sonrası metrik karşılaştırması, geri bildirim formu ve **ROI hesaplayıcısı** bulunur. |

---

## 5. Mimari Yapı ve Klasör Düzeni

```text
otel-platform-projesi/
├── domain/          # Saf iş kuralları, modeller ve doğrulama mantığı (framework bağımsız)
├── service/         # Uygulama servisleri, veritabanı şeması (Drizzle) ve iş akışları
├── ui/              # Next.js App Router sayfaları, bileşenler, grafikler ve i18n
├── data/            # Başlangıç ve 12 aylık demo verileri (seed)
├── tests/           # Birim ve entegrasyon testleri (21 dosya, 94 test)
├── android/         # Capacitor Android projesi
├── .github/         # CI doğrulama ve Android APK build workflow'ları
└── docs/            # Teknik kararlar, Kullanım Kılavuzu ve faz dokümanları (docs/fazlar/)
```

---

## 6. Doğrulama ve Test Komutları

```bash
npm run typecheck   # TypeScript tip kontrolü (tsc --noEmit)
npm run lint        # ESLint kod kalitesi kontrolü
npm test            # Vitest test paketi (21 dosya, 94 test)
npm run build       # Production derlemesi
```

---

## 7. Tamamlanan Fazlar

<details>
<summary>15 Fazın Tamamı Tamamlandı (Detaylar için tıklayın)</summary>

- [x] [Faz 01 — Keşif ve Proje İskeleti](docs/fazlar/faz-01-kesif-ve-proje-iskeleti/README.md)
- [x] [Faz 02 — Çok Kiracılı Temel, RBAC ve Audit](docs/fazlar/faz-02-cok-kiracili-temel-rbac-ve-audit/README.md)
- [x] [Faz 03 — Tasarım Sistemi ve Kabuk](docs/fazlar/faz-03-tasarim-sistemi-ve-kabuk/README.md)
- [x] [Faz 04 — Yönetim Modülü](docs/fazlar/faz-04-yonetim-modulu/README.md)
- [x] [Faz 05 — PMS Rezervasyon ve Envanter](docs/fazlar/faz-05-pms-rezervasyon-ve-envanter/README.md)
- [x] [Faz 06 — PMS Ön Büro, Housekeeping ve Gece Denetimi](docs/fazlar/faz-06-pms-onburo-housekeeping-gece-denetimi/README.md)
- [x] [Faz 07 — POS ve Dijital Folio](docs/fazlar/faz-07-pos-ve-dijital-folio/README.md)
- [x] [Faz 08 — F&B Maliyet Kontrol](docs/fazlar/faz-08-fb-maliyet-kontrol/README.md)
- [x] [Faz 09 — Finans, USALI ve Mevzuat](docs/fazlar/faz-09-finans-usali-ve-mevzuat/README.md)
- [x] [Faz 10 — Enerji ve Kayıp-Kaçak](docs/fazlar/faz-10-enerji-ve-kayip-kacak/README.md)
- [x] [Faz 11 — RMS Gelir Yönetimi](docs/fazlar/faz-11-rms-gelir-yonetimi/README.md)
- [x] [Faz 12 — Kanal Entegrasyonları](docs/fazlar/faz-12-kanal-entegrasyonlari/README.md)
- [x] [Faz 13 — Yönetim Dashboard](docs/fazlar/faz-13-yonetim-dashboard/README.md)
- [x] [Faz 14 — Güvenlik, Performans ve Yedekleme](docs/fazlar/faz-14-guvenlik-performans-ve-yedekleme/README.md)
- [x] [Faz 15 — Pilot, Demo ve Pazarlama](docs/fazlar/faz-15-pilot-demo-ve-pazarlama/README.md)

</details>
