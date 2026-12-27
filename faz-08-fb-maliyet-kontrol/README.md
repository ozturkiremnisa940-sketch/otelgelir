# FAZ 8: Modül 5, F&B Cost Control

> **Antigravity komutu:** `faz-08-fb-maliyet-kontrol/README.md dosyasını ve docs/TASARIM.md oku. AGENTS.md kurallarına uy. Varsa docs/STATE.md'ye bak. Önce en fazla 15 maddelik plan çıkar ve onayımı bekle. Onaydan sonra sırayla uygula, testleri çalıştır, biten kutuları [x] yap, commit at ve STATE.md'ye en fazla 20 satır özet ekle. Faz dışına çıkma.`

**Amaç:** Mutfak ve depodaki kaçağı görünür yapmak.
**Bağımlılık:** Faz 7

### Reçete
- [ ] Stok kartı, birimler ve dönüşümler (kg, g, lt, ml, adet, porsiyon)
- [ ] Reçete, alt reçete, porsiyon, gramaj, fire oranı
- [ ] Alternatif malzeme ve öncelik
- [ ] Reçete versiyonu: satış, satış anındaki versiyonla maliyetlenir

### Stok
- [ ] Değişmez stok hareket defteri; çoklu depo ve transfer
- [ ] Satışta reçeteye göre otomatik düşüm; iptalde ters hareket
- [ ] İade, ikram, personel yemeği ve zayi ayrı hareket tipleri
- [ ] Lot ve SKT takibi, FEFO, yaklaşan SKT alarmı
- [ ] Negatif stok politikası: engelle, uyar veya onayla (tesis ayarı)
- [ ] Ağırlıklı ortalama maliyet

### Satın alma ve sayım
- [ ] Tedarikçi, talep, onay, satın alma siparişi
- [ ] Mal kabul: kısmi teslim, fiyat/miktar farkı, lot
- [ ] Sipariş–mal kabul–fatura üçlü eşleşme
- [ ] Mobil sayım; kör sayım seçeneği; fark onayı
- [ ] Teorik–fiili tüketim sapması, eşik alarmı, sorumlu görevi
- [ ] Menü mühendisliği matrisi (kârlılık × popülerlik)

**Kabul:** Örnek senaryoda sapma elle hesapla kuruşu kuruşuna uyuyor.

## Bu fazın "bitti" kontrolü
- [ ] Kabul kriteri gösterilebiliyor
- [ ] Tenant izolasyonu ve yetki testleri geçiyor
- [ ] Kritik işlemler audit log'da
- [ ] Mobil, tablet ve klavye kontrolü yapıldı
- [ ] Boş, hata ve yükleniyor durumları var
- [ ] Seed verisi güncellendi
- [ ] `docs/STATE.md` yazıldı, commit atıldı
