# FAZ 8: Modül 5, F&B Cost Control

> **Antigravity komutu:** `faz-08-fb-maliyet-kontrol/README.md dosyasını ve docs/TASARIM.md oku. AGENTS.md kurallarına uy. Varsa docs/STATE.md'ye bak. Önce en fazla 15 maddelik plan çıkar ve onayımı bekle. Onaydan sonra sırayla uygula, testleri çalıştır, biten kutuları [x] yap, commit at ve STATE.md'ye en fazla 20 satır özet ekle. Faz dışına çıkma.`

**Amaç:** Mutfak ve depodaki kaçağı görünür yapmak.
**Bağımlılık:** Faz 7

### Reçete

- [x] Stok kartı, birimler ve dönüşümler (kg, g, lt, ml, adet, porsiyon)
- [x] Reçete, alt reçete, porsiyon, gramaj, fire oranı
- [x] Alternatif malzeme ve öncelik
- [x] Reçete versiyonu: satış, satış anındaki versiyonla maliyetlenir

### Stok

- [x] Değişmez stok hareket defteri; çoklu depo ve transfer
- [x] Satışta reçeteye göre otomatik düşüm; iptalde ters hareket
- [x] İade, ikram, personel yemeği ve zayi ayrı hareket tipleri
- [x] Lot ve SKT takibi, FEFO, yaklaşan SKT alarmı
- [x] Negatif stok politikası: engelle, uyar veya onayla (tesis ayarı)
- [x] Ağırlıklı ortalama maliyet

### Satın alma ve sayım

- [x] Tedarikçi, talep, onay, satın alma siparişi
- [x] Mal kabul: kısmi teslim, fiyat/miktar farkı, lot
- [x] Sipariş–mal kabul–fatura üçlü eşleşme
- [x] Mobil sayım; kör sayım seçeneği; fark onayı
- [x] Teorik–fiili tüketim sapması, eşik alarmı, sorumlu görevi
- [x] Menü mühendisliği matrisi (kârlılık × popülerlik)

**Kabul:** Örnek senaryoda sapma elle hesapla kuruşu kuruşuna uyuyor.

## Bu fazın "bitti" kontrolü

- [x] Kabul kriteri gösterilebiliyor
- [x] Tenant izolasyonu ve yetki testleri geçiyor
- [x] Kritik işlemler audit log'da
- [x] Mobil, tablet ve klavye kontrolü yapıldı
- [x] Boş, hata ve yükleniyor durumları var
- [x] Seed verisi güncellendi
- [x] `docs/STATE.md` yazıldı, commit atıldı
