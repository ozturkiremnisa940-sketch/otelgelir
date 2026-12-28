# OtelOS — Detaylı Kullanım Kılavuzu

Bu kılavuz, **Otel Yönetim Platformu (OtelOS)** içindeki her ekranı, her sekmeyi ve her butonun ne işe yaradığını son kullanıcı gözüyle adım adım anlatır.

---

## 1. Giriş, Oturum ve Genel Arayüz

### Giriş Ekranı (`/login`) ve Oturumlar (`/sessions`)
1. `/login` sayfasını açın.
2. Üstteki sekmelerden **Şifre** veya **PIN** yöntemini seçin.
3. Bilgilerinizi girip giriş yapın.
4. Açık olan cihaz ve oturumlarınızı görmek veya yönetmek için sol menüden **Oturumlar (`/sessions`)** sayfasına geçin.

### Genel Arayüz Çubuğu (`AppShell`)
Her sayfanın solunda ana menü, üstünde ise hızlı kontrol araçları bulunur:
- **Tesis (Property) Seçici:** Yetkili olduğunuz oteller arasında tek tıkla geçiş yaparsınız. Seçtiğiniz otele göre tüm veriler izole edilir; bir otelin kullanıcısı başka otelin verisini göremez.
- **Komut Paleti (`Ctrl + K` veya `Cmd + K`):** Klavyeden basarak istediğiniz modüle veya sayfaya anında zıplayabilirsiniz.
- **Menü Daraltma (`«` / `»`):** Sol menüyü küçültüp çalışma alanını genişletebilirsiniz.
- **Tema ve Dil:** Açık/koyu tema arasında geçiş yapabilir, arayüz dilini değiştirebilirsiniz.

---

## 2. Rol Bazlı Ana Ekran (`/`)

Ana sayfaya girdiğinizde üst bölümde **4 farklı rol sekmesi** yer alır. Hangi görevdeyseniz o sekmeye tıklayarak ekranı kendinize göre şekillendirebilirsiniz:
1. **Ön Büro (`FRONT_DESK`):** Günlük giriş/çıkış yapacak misafirler, oda numaraları ve bakiye durumları.
2. **POS Kasiyer (`POS_CASHIER`):** Restoran/bar satış özeti ve açık adisyonlar.
3. **Muhasebe (`ACCOUNTANT`):** Açık bakiyeler, tahsilat ve finansal uyarılar.
4. **Otel Müdürü (`PROPERTY_MANAGER`):** Tüm otelin KPI kartları, grafikler ve *"Bugün ilgilenmen gerekenler"* uyarıları.

**Nasıl Kullanılır?**
- Tablodaki herhangi bir rezervasyon satırına tıkladığınızda sağdan **Detay Paneli (`SidePanel`)** açılır.
- Kritik bir işlem veya değişiklik yaptığınızda açılan **Gerekçe Penceresi (`ReasonDialog`)** içine nedenini yazıp onaylarsınız; bu kayıt denetim izine (audit log) işlenir.

---

## 3. Yönetim Dashboard (`/dashboard`) — Genel Müdür Ekranı

Otelin büyük resmini ve kârlılığını görmek için kullanılır:
- **Dönem Seçimi:** Üstteki dönem butonlarıyla günlük, haftalık veya aylık görünümü seçin.
- **Yönetici KPI Kartları:** Doluluk, ADR, RevPAR, toplam ciro ve kârlılık göstergelerini inceleyin.
- **Net Kâr Köprüsü:** Oda, POS, F&B maliyeti ve enerji giderlerinin net kâra etkisini adım adım görün.
- **Kaçak Radarı:** Stok farkı, olağandışı gece tüketimi veya fiyat sapması gibi kârı eriten riskleri tek listede yakalayın.
- **Rapor Gönderimi & Dışa Aktarma:** Alıcı e-posta adresini (ör. `yonetici@otel.com`) yazıp özet raporu gönderin veya son dışa aktarma önizlemesini indirin.

---

## 4. PMS — Rezervasyon ve Envanter (`/pms`)

Rezervasyon ve oda kapasitesi yönetimi burada yapılır:
- **Takvim / TapeChart Görünümü:** Odaları ve tarih aralıklarını yatay takvim üzerinde görün.
- **Yeni Rezervasyon Oluşturma:** *"Yeni Rezervasyon"* sihirbazını (`NewReservationWizard`) açıp misafir bilgisi, giriş-çıkış tarihi ve oda tipini seçerek kaydı tamamlayın. Kayıt takvimde anında görünür.
- **Envanter & Overbooking Limiti:** Oda tipi bazında satılabilir oda sayısını ve overbooking limitini ilgili alandan güncelleyin.

---

## 5. Ön Büro (`/front-desk`) — Resepsiyon, Housekeeping, Teknik & Kayıp Eşya

Resepsiyonun gün boyu kullandığı ana operasyon ekranıdır:
- **Resepsiyon KPI & Giriş/Çıkışlar:** Beklenen girişler (Check-in) ve çıkışlar (Check-out) listesinde misafirin yanındaki işlem butonuna basarak oda teslimini veya çıkışını yapın.
- **Housekeeping (Kat Hizmetleri):** **Kat Filtresi** ile kat seçin, odaların temiz/kirli/kontrol bekliyor durumlarını güncelleyin.
- **Teknik Arıza Bildirimi:** **Arızalı Oda** açılır listesinden odayı seçin, arıza başlığını yazın (ör. *"Klima su akıtıyor"*) ve teknik servis iş emri oluşturun.
- **Kayıp Eşya (`Lost & Found`):** **Bulunan yer** (ör. *"Oda 101 / Lobi"*) ve **Eşya adı** (ör. *"Şarj aleti"*) alanlarını doldurup kayıt açın.
- **Gece Denetimi (Night Audit):** Gün sonu kapanış kontrollerini ve oda basımlarını tamamlayın.

---

## 6. POS & Dijital Folio (`/pos`) — Restoran, Bar ve Mutfak

Restoran/bar satışlarını yönetmek ve oda hesabına aktarmak için kullanılır:
1. **Canlı Adisyon Sekmesi:** Masayı veya siparişi seçin, menüden ürünleri adisyona ekleyin.
2. **Ödeme veya Odaya Yaz:** Ödemeyi nakit/kart olarak kapatabilir veya **"Odaya Yaz"** seçeneğiyle tutarı doğrudan misafirin oda folyosuna işleyebilirsiniz. Bu işlemde hem folio bakiyesi artar hem de mutfak stoğu eşzamanlı düşer.
3. **Mutfak Ekranı (`Kitchen`):** Hazırlanacak siparişlerin durumunu mutfak ekibi buradan takip eder.
4. **Vardiya (`Shift`):** Kasa vardiya açılış/kapanış ve Z-raporu özetini buradan alın.

---

## 7. F&B Maliyet Kontrol (`/fb-cost`) — Mutfak, Stok ve Satın Alma

Yiyecek-içecek maliyetlerini ve fireyi kontrol altında tutmak için kullanılır:
- **Depo Stokları & FEFO Lot Takibi:** Son kullanma tarihi yaklaşan ürünleri (FEFO) takip edin; üstteki **Negatif stok politikası** seçimiyle stok sıfırın altına düştüğünde sistemin uyarı mı vereceğini yoksa işlemi engelleyeceğini belirleyin.
- **Satın Alma & 3'lü Eşleşme:** Sipariş, irsaliye ve fatura miktarlarını karşılaştırarak fazla/eksik teslimatları yakalayın.
- **Stok Sayımı & Sapma Alarmı:** Sayım sekmesinde her ürün için **sayılan miktar** kutusuna eldeki gerçek stoğu yazın. Sistem teorik stokla karşılaştırır ve eksik ürün (ör. eksik et) varsa otomatik **sapma alarmı** üretir.

---

## 8. Finans — USALI & Mevzuat (`/finance`)

Muhasebe ve yasal uyumluluk işlemlerinin merkezi:
- **Mizan (`Trial Balance`):** Hesap bazlı borç, alacak ve bakiye hareketlerini inceleyin.
- **USALI Eşleştirme:** Otel muhasebe kodlarını uluslararası USALI departman standartlarıyla eşleştirin.
- **Mutabakat (`Reconciliation`):** Banka, POS ve kanal tahsilatlarını karşılaştırıp mutabakat yapın.
- **Faturalar & e-Fatura / e-Arşiv Kuyruğu:** Kesilen faturaları görüntüleyin, bekleyen e-Fatura/e-Arşiv belgelerini kuyruktan gönderin.
- **e-Defter Dışa Aktarma & Vergi Kuralları:** Üstteki butonla e-Defter çıktısı alın; tarih geçerlilikli vergi kuralları tablosundan KDV/konaklama vergisi oranlarını izleyin.

---

## 9. RMS — Gelir Yönetimi (`/rms`)

Oda fiyatlarını doluluğa göre optimize etmek için kullanılır:
- **Fiyat Önerileri Sekmesi:** Sistem doluluk arttığında tarih ve oda tipi bazında yeni fiyat önerisi üretir.
- **"Neden bu fiyat?" Açıklaması:** Önerinin yanındaki detay/gerekçe alanını açarak sistemin bu fiyatı hangi doluluk ve talep verisine göre önerdiğini okuyun, ardından **Onayla** veya **Reddet** butonuna basın.
- **Fiyat Simülatörü:** Farklı fiyat senaryolarının tahmini doluluk ve gelir üzerindeki etkisini test edin.

---

## 10. Kanal Entegrasyonları (`/channels`)

OTA (Booking, Expedia vb.) ve web satış kanallarını yönetmek için kullanılır:
- **Kanal Bağlantıları & Eşleştirmeler (`Mappings`):** Otelinizdeki oda tiplerini ve fiyat planlarını dış kanallardaki karşılıklarıyla eşleştirin.
- **Push Sync:** Güncel müsaitlik ve fiyatları kanallara tek tıkla gönderin.
- **Hata Kuyruğu:** Senkronizasyon sırasında hata alan kayıtları inceleyip yeniden deneyin.
- **Web Rezervasyon Motoru (`Web Booking`):** Kendi otel web siteniz üzerinden doğrudan rezervasyon alma akışını test edin.

---

## 11. Enerji & Kayıp-Kaçak (`/energy`)

Elektrik, su ve doğalgaz tüketimindeki gizli kaçakları yakalamak için kullanılır:
- **Sayaç Okuma Girişi:** **Sayaç seçin** listesinden ilgili sayacı seçip **Ham sayaç endeksi** değerini girerek kaydedin.
- **Anomali & Kaçak Tespiti:** Özellikle gece saatlerinde olağandışı su veya enerji tüketimi olduğunda sistem uyarı üretir ve teknik ekip için doğrulama görevi oluşturur.
- **Görevi Kapatma:** Teknik inceleme sonrası açıklama alanına bulguyu yazın (ör. *"Kazan dairesi geri dönüş vanasında sızıntı tespit edildi."*) ve görevi kapatın.

---

## 12. Yönetim, Güvenlik ve SaaS Platform (`/admin`, `/security`, `/platform-admin`)

- **Yönetim (`/admin`):** 6 sekmeden oluşur:
  1. **Onay Merkezi:** Bekleyen fiyat, indirim veya kritik işlem onayları.
  2. **Bildirim Merkezi:** Sistem ve operasyon uyarıları.
  3. **Tesis Kurulum Sihirbazı:** Yeni otel/tesis ekleme ve temel ayarlar.
  4. **Rol Matrisi (RBAC):** Hangi rolün hangi modüle/işleme yetkili olduğunu görüntüleme ve düzenleme.
  5. **Kullanıcı Yönetimi:** Personel hesabı ekleme ve rol atama.
  6. **Denetim İzi (Audit Log):** Kimin, ne zaman, hangi veriyi değiştirdiğinin değiştirilemez kaydı.
- **Güvenlik (`/security`):** STRIDE Tehdit Modeli, OWASP Güvenlik Başlıkları & Anahtar Döndürme, SLO & yük testi metrikleri, Yedekleme/PITR tatbikat geçmişi, KVKK 72 saat olay müdahale takibi ve veri sınıflandırma/imha politikaları.
- **Platform Yönetici Paneli (`/platform-admin`):** SaaS düzeyinde tüm kiracı (tenant) otellerin paket/plan (`Temel`, `Pro`, `Kurumsal`) yönetimini yapar.

---

## 13. Pilot, Demo ve Tanıtım (`/pilot`, `/landing`)

- **Pilot & Demo Merkezi (`/pilot`):**
  - **Demo Verisi & Sıfırlama:** 12 aylık gerçekçi demo verisini inceleyebilir, sunum veya test sonrası **tek tuşla sıfırlama** yapabilirsiniz.
  - **Kullanım Turu & Günlük Kontrol Listesi:** İlk kez kullanan personel için rehber adımları ve günlük kontrol listesini takip edin.
  - **Pilot Başlangıç Ölçümü:** Fire oranı, enerji/dolu oda, ADR, RevPAR ve kapanış süresi gibi metriklerin pilot öncesi ve sonrası karşılaştırmasını görün.
  - **Geri Bildirim:** Modül, önem derecesi ve puan seçerek pilot geri bildirimi gönderin.
- **Tanıtım Sayfası (`/landing`):** Değer vaadi, 9 modül özeti, paket karşılaştırması ve yatırım getirisi (ROI) hesaplayıcısı yer alır.
