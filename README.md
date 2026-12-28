<div align="center">

# OtelOS — Otel Yönetim Platformu

Çok kiracılı (**multi-tenant**), rol tabanlı erişim kontrollü (**RBAC**) ve denetim izli (**audit log**) uçtan uca otel operasyon ve gelir yönetimi platformu.

![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)
![React](https://img.shields.io/badge/React-19-149eca?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178c6?logo=typescript)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Drizzle_ORM-4169e1?logo=postgresql)
![Vitest](https://img.shields.io/badge/Tests-94_Passed-22c55e?logo=vitest)
![Android](https://img.shields.io/badge/Mobile-Capacitor_Android-3ddc84?logo=android)

</div>

---

## Detaylı Kullanım Kılavuzu

Bu bölüm, **OtelOS** içindeki her ekranı, her sekmeyi ve her işlemin nasıl yapılacağını adım adım anlatır. *(Ayrıca bkz. [docs/KULLANIM_KILAVUZU.md](docs/KULLANIM_KILAVUZU.md))*

### 1. Kurulum, Giriş ve Genel Arayüz

#### Sunucuyu Başlatma
```bash
npm install
# İsteğe bağlı PostgreSQL: docker compose up -d && npm run db:migrate
npm run dev
```
Tarayıcıdan `http://localhost:3000` adresini açın.

#### Giriş (`/login`) ve Oturumlar (`/sessions`)
- `/login` sayfasında **Şifre** veya **PIN** sekmesini seçerek oturum açabilirsiniz.
- Açık cihaz ve oturumlarınızı `/sessions` ekranından takip edebilirsiniz.

#### Genel Arayüz Kontrolleri (`AppShell`)
- **Tesis (Property) Seçici:** Yetkili olduğunuz oteller arasında geçiş yapın. Seçilen otele göre tüm veriler izole edilir; başka otelin verisi kesinlikle görünmez.
- **Komut Paleti (`Ctrl + K` / `Cmd + K`):** Klavyeden hızlıca sayfa ve işlem arayın.
- **Menü Daraltma (`«` / `»`):** Sol menüyü daraltıp ekran alanını genişletin.
- **Tema ve Dil:** Açık/koyu tema geçişi ve çoklu dil desteği kullanın.

---

### 2. Rol Bazlı Ana Ekran (`/`)

Üstteki **4 rol sekmesinden** görevinize uygun olanı seçin:
1. **Ön Büro (`FRONT_DESK`):** Günlük giriş/çıkış yapacak misafirler, oda numaraları ve bakiye durumları.
2. **POS Kasiyer (`POS_CASHIER`):** Restoran/bar satış özeti ve açık adisyonlar.
3. **Muhasebe (`ACCOUNTANT`):** Açık bakiyeler, tahsilatlar ve finansal uyarılar.
4. **Otel Müdürü (`PROPERTY_MANAGER`):** Tüm otelin KPI kartları, grafikler ve *"Bugün ilgilenmen gerekenler"* uyarıları.

- Tablodaki bir rezervasyon satırına tıkladığınızda sağdan **Detay Paneli (`SidePanel`)** açılır.
- Kritik işlemlerde açılan **Gerekçe Penceresi (`ReasonDialog`)** üzerinden açıklama girilerek onay verilir ve kayıt audit log'a düşer.

---

## Modüller ve Adım Adım Kullanım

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

## Mimari Yapı

```text
otel-platform-projesi/
├── domain/          # Saf iş kuralları, modeller ve doğrulama mantığı
├── service/         # Uygulama servisleri, veritabanı erişimi ve iş akışları
├── ui/              # Next.js App Router sayfaları, bileşenler, grafikler ve i18n
├── data/            # Başlangıç ve demo verileri (seed)
├── tests/           # Birim ve entegrasyon testleri (21 dosya, 94 test)
├── android/         # Capacitor Android projesi
└── docs/            # Teknik kararlar, Kullanım Kılavuzu ve faz dokümanları (docs/fazlar/)
```

---

## Doğrulama Komutları

```bash
npm run typecheck   # TypeScript tip kontrolü
npm run lint        # ESLint kod kalitesi kontrolü
npm test            # Vitest test paketi (21 dosya, 94 test)
npm run build       # Production derlemesi
```

---

## Tamamlanan Fazlar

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
