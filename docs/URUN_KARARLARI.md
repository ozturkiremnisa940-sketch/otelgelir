# Faz 1 — Ürün Kararları

Bu belge Faz 1 kapsamında sabitlenen KPI formüllerini, pilot otel senaryosunu, rol bazlı günlük iş akışlarını ve dış bağımlılık stratejisini tanımlar.

---

## 1. KPI Formülleri ve Özel Oda Durumlarının Etkisi

Tüm parasal değerler **minor unit (kuruş)** cinsinden tam sayı olarak saklanır; oranlar ve yüzdeler raporlama katmanında hesaplanır.

### Temel Formüller

- **OCC (Doluluk):** `Satılan Oda / Satılabilir Oda`
- **ADR (Ortalama Oda Fiyatı):** `Oda Geliri / Satılan Oda`
- **RevPAR:** `Oda Geliri / Satılabilir Oda`
- **TRevPAR:** `Toplam Gelir / Satılabilir Oda`
- **GOPPAR:** `GOP / Satılabilir Oda`

### Özel Oda Durumlarının Formüllere Etkisi

| Oda Durumu                     | Fiziksel Envanter | Satılabilir Oda (Available) | Satılan Oda (Sold)     | Açıklama                                                                                                                                                                        |
| ------------------------------ | ----------------- | --------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Normal Satılan (Paid)**      | Dahil             | Dahil                       | Dahil                  | Oda geliri üretir; OCC, ADR ve RevPAR'a doğrudan girer.                                                                                                                         |
| **Ücretsiz Oda (Comp)**        | Dahil             | Dahil                       | **Hariç** (varsayılan) | Misafir konaklar ancak ticari oda geliri üretmez. OCC ve ADR'yi yapay olarak düşürmemek için varsayılan olarak "Satılan Oda" sayılmaz; ayrı `comp_rooms` metriğinde raporlanır. |
| **Personel Odası (House Use)** | Dahil             | **Hariç**                   | **Hariç**              | İşletme içi kullanım olduğu için ticari kapasiteden (Satılabilir Oda) düşülür.                                                                                                  |
| **Bakımdaki Oda (OOO)**        | Dahil             | **Hariç**                   | **Hariç**              | Fiziksel olarak satılamaz durumda olduğu için Satılabilir Oda sayısından düşülür (`Satılabilir = Fiziksel - OOO - House Use`).                                                  |

> Not: Tesis ayarlarından "Comp odaları doluluğa dahil et" seçeneği ileride konfigüre edilebilir bırakılsa da platform varsayılanı yukarıdaki USALI uyumlu kuraldır.

---

## 2. Pilot Otel Senaryosu

Tüm seed verileri, test senaryoları ve demo akışları aşağıdaki pilot otel profili üzerine kurulacaktır:

- **Toplam Kapasite:** 60 oda, 4 kat (Kat 1–4, kat başına 15 oda)
- **Oda Tipleri (5 tip):**
  1. `STD` — Standart Oda (24 oda)
  2. `SUP` — Superior Oda (16 oda)
  3. `DLX` — Deluxe Oda (10 oda)
  4. `FAM` — Aile Odası (6 oda)
  5. `STE` — Suite (4 oda)
- **F&B / Satış Noktaları:** 1 Ana Restoran (kahvaltı + a la carte + oda servisi)
- **Stok / Depo:** 2 Depo (Ana Kuru Gıda/İçecek Deposu + Mutfak/Bar Günlük Deposu)
- **Para Birimi ve Saat Dilimi:** `TRY` (kuruş bazlı), `Europe/Istanbul`

---

## 3. 6 Rol İçin Günlük İş Akışı

| Rol                        | Sabah / Açılış                                                                                                  | Gün İçi                                                                                                               | Kapanış / Raporlama                                                                          |
| -------------------------- | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| **Resepsiyon (Ön Büro)**   | Günlük giriş/çıkış listesini kontrol eder, oda atamalarını yapar, housekeeping ile oda hazır durumunu doğrular. | Check-in/check-out, kimlik/KBS kaydı, folio tahsilatı ve ekstra ekleme, walk-in ve telefon rezervasyonu.              | Vardiya kasa devri, açık folio kontrolü, gece denetimi öncesi no-show adaylarını işaretleme. |
| **Housekeeping**           | Kat listesini ve öncelikli (erken giriş / VIP) odaları alır.                                                    | Oda durumlarını (`Kirli → Temiz → Kontrol Edildi`) mobil/tabletten günceller, minibar ve teknik arıza (OOO) bildirir. | Gün sonu oda durumu mutabakatı ve kayıp/buluntu eşya kaydı.                                  |
| **Mutfak / Depo**          | Günlük kahvaltı/kişi sayısı (in-house) öngörüsünü görür, depodan mutfağa transfer yapar.                        | Reçete bazlı üretim, POS satışlarından otomatik stok düşümü, mal kabul ve irsaliye girişi.                            | Günlük fiili sayım, teorik–fiili maliyet sapması ve fire/zayi kontrolü.                      |
| **Muhasebe**               | Önceki günün gece denetimi, POS/kasa ve banka mutabakatını kontrol eder.                                        | Acenta/şirket cari faturaları, e-Fatura/e-Arşiv kesimi, tedarikçi faturaları ve ters kayıt düzeltmeleri.              | USALI gelir/gider sınıflandırması, KDV ve konaklama vergisi kontrolü.                        |
| **Gelir Yöneticisi (RMS)** | Pickup, pace ve rakip/talep sinyallerini inceler.                                                               | Oda tipi bazlı fiyat ve kısıt (MinLOS, stop-sell) güncellemeleri, kanal paritesi kontrolü.                            | "Neden bu fiyat?" kararlarının etkisini ve ADR/RevPAR gerçekleşmesini izleme.                |
| **Genel Müdür**            | Sabah özet ekranından doluluk, gece denetimi sonucu ve kritik uyarıları (kaçak/arıza) görür.                    | Departman hedefleri, yüksek tutarlı iade/indirim onayları, misafir şikayet/VIP takibi.                                | Ciro → Net Kâr köprüsü, GOPPAR, enerji ve F&B sapma özeti.                                   |

---

## 4. Dış Bağımlılık Listesi ve Simülatör Adaptör Stratejisi

Canlı entegrasyon erişimi olmayan ortamlarda (geliştirme, CI, demo) her dış bağımlılık için arayüz (port) tanımlanır ve **simülatör adaptörü** kullanılır.

| Bağımlılık                | Amaç                                                      | Üretim Sağlayıcısı (Örnek)  | Simülatör Adaptörü Davranışı                                                                      |
| ------------------------- | --------------------------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------- |
| **Channel Manager**       | Müsaitlik, fiyat, kısıt gönderimi ve rezervasyon çekimi   | HotelRunner / SiteMinder    | Bellek/DB içi mock kanal kuyruğu; deterministik senkronizasyon ve yapay gecikme/hata enjeksiyonu. |
| **OTA (Doğrudan)**        | Booking.com, Expedia vb. rezervasyon webhook'ları         | OTA Partner API             | Örnek XML/JSON rezervasyon ve iptal webhook üreticisi.                                            |
| **e-Fatura / e-Arşiv**    | Yasal fatura kesimi ve durum sorgulama                    | QNB / Logo / Uyumsoft       | Geçerli ETTN üreten, PDF/XML taslak dönen deterministik simülatör.                                |
| **Ödeme (Sanal POS)**     | Ön provizyon, tahsilat, iade (yalnızca token saklanır)    | İyzico / Stripe / Banka POS | Kart token'ı üreten, test tutarlarına göre başarı/red dönen simülatör.                            |
| **KBS (Kimlik Bildirim)** | Giriş/çıkış yapan misafirlerin emniyet/jandarma bildirimi | EGM / Jandarma KBS          | Şema doğrulaması yapan ve bildirim referans numarası dönen mock servis.                           |
| **Enerji / Akıllı Sayaç** | Elektrik, su, doğalgaz tüketim okumaları                  | Modbus / MQTT / IoT Gateway | Kat ve bölge bazlı saatlik sentetik tüketim ve anomali üreteci.                                   |
| **Hava Verisi**           | Talep tahmini ve enerji baz çizgisi (derece-gün)          | Open-Meteo / OpenWeather    | Pilot otel konumu için önbellekli/sentetik sıcaklık ve yağış verisi.                              |
