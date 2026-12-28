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

## Kullanım Kılavuzu

Bu bölüm, **Otel Yönetim Platformu (OtelOS)** uygulamasının kurulumunu, temel arayüz kontrollerini, rol bazlı kullanımını, tüm modüllerini ve sık kullanılan iş akışlarını adım adım açıklar. *(Ayrıca bkz. [docs/KULLANIM_KILAVUZU.md](docs/KULLANIM_KILAVUZU.md))*

### 1. Kurulum ve Çalıştırma

#### Bağımlılıkları Yükleme
```bash
npm install
```

#### Veritabanı (İsteğe Bağlı — PostgreSQL)
```bash
docker compose up -d
npm run db:migrate
```

#### Geliştirme Sunucusunu Başlatma
```bash
npm run dev
```

Tarayıcıdan `http://localhost:3000` adresini açabilirsiniz.

---

### 2. Arayüz ve Genel Kontroller (`AppShell`)

Uygulamanın tüm sayfalarında sol tarafta ana menü, üstte ise hızlı kontrol araçları yer alır:

- **Tesis (Property) Seçici:** Çok kiracılı (multi-tenant) yapı sayesinde yetkili olduğunuz oteller arasında geçiş yapabilirsiniz.
- **Komut Paleti (`Ctrl + K` / `Cmd + K`):** Klavyeden hızlıca sayfa ve işlem aramak için kullanılır.
- **Menü Daraltma / Genişletme:** Sol menüdeki `«` / `»` düğmesi ile menüyü daraltıp ekran alanını büyütebilirsiniz.
- **Tema ve Dil:** Açık/koyu tema geçişi ve çoklu dil desteği sunar.

---

### 3. Giriş ve Rol Bazlı Ana Ekran

#### Giriş Ekranı (`/login`)
- **Şifre** veya **PIN** sekmesi ile giriş yöntemini seçerek oturum açabilirsiniz.
- Aktif oturumlarınızı `/sessions` sayfasından görüntüleyebilirsiniz.

#### Rol Bazlı Ana Ekran (`/`)
Ana sayfada dört farklı operasyonel rol görünümü arasında geçiş yapabilirsiniz:
1. **Ön Büro (`FRONT_DESK`):** Günlük giriş/çıkışlar, oda durumları ve misafir bakiyeleri.
2. **POS Kasiyer (`POS_CASHIER`):** Restoran/bar satışları ve hızlı oda hesabına aktarım.
3. **Muhasebe (`ACCOUNTANT`):** Finansal özetler, açık bakiyeler ve USALI uyumlu kayıtlar.
4. **Otel / Tesis Müdürü (`PROPERTY_MANAGER`):** Tüm departmanların KPI özetleri, dikkat gerektiren uyarılar ve kârlılık göstergeleri.

Tablodaki bir rezervasyon satırına tıklandığında yan panel (`SidePanel`) açılarak detayları gösterir; kritik onaylarda gerekçe penceresi (`ReasonDialog`) üzerinden açıklama girilir.

---

### 4. Modüller ve Sayfalar

| Modül | Rota | Açıklama |
| :--- | :--- | :--- |
| **Rol Bazlı Ana Ekran** | `/` | `FRONT_DESK`, `POS_CASHIER`, `ACCOUNTANT`, `PROPERTY_MANAGER` rolleri için özelleşmiş ana görünüm |
| **Yönetim Dashboard** | `/dashboard` | Genel müdür kârlılık özeti, net kâr köprüsü ve kaçak radarı |
| **PMS & Ön Büro** | `/pms`, `/front-desk` | Oda envanteri, rezervasyon takvimi, check-in/out, housekeeping ve gece denetimi |
| **POS & Dijital Folio** | `/pos` | Restoran/bar satışlarının eşzamanlı stok düşümü ve oda folyosuna aktarımı |
| **F&B Maliyet Kontrol** | `/fb-cost` | Reçete yönetimi, stok sayımı ve eksik ürün / fire sapma alarmları |
| **Finans (USALI)** | `/finance` | USALI standardına uygun gelir-gider takibi ve departman kârlılığı |
| **RMS (Gelir Yönetimi)** | `/rms` | Doluluk bazlı dinamik fiyat önerileri ve açıklanabilir (*"Neden bu fiyat?"*) onay akışı |
| **Kanal Entegrasyonları** | `/channels` | OTA ve dış satış kanallarıyla senkronizasyon ve mutabakat |
| **Enerji & Kayıp-Kaçak** | `/energy` | Tüketim izleme ve olağandışı gece tüketimleri için doğrulama görevleri |
| **Güvenlik & Yönetim** | `/security`, `/admin`, `/platform-admin` | Kiracı izolasyonu, RBAC yetki matrisi, aktif oturumlar ve audit log |
| **Pilot & Demo** | `/pilot`, `/landing` | 12 aylık demo verisi, tek tuşla sıfırlama ve ROI hesaplayıcısı |

---

### 5. Sık Kullanılan İş Akışları

1. **Yeni Rezervasyon ve Check-in:** `/pms` üzerinden rezervasyonu oluşturun → `/front-desk` ekranından misafiri odaya alın (Check-in).
2. **Odaya Harcama İşleme:** `/pos` ekranından siparişi seçin → "Odaya Yaz" ile misafirin dijital folyosuna aktarın (stok ve bakiye eşzamanlı güncellenir).
3. **Fiyat Önerisini Onaylama:** `/rms` sayfasında önerilen fiyatı inceleyin → *"Neden bu fiyat?"* gerekçe detayını kontrol edip onaylayın.
4. **Demo Verisini Sıfırlama:** Sunum veya test sonrası `/pilot` ekranından demo verilerini tek tuşla başlangıç durumuna döndürebilirsiniz.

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
