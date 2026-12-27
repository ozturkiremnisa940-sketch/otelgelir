# FAZ 10: Modül 7, Enerji ve kayıp/kaçak

> **Antigravity komutu:** `faz-10-enerji-ve-kayip-kacak/README.md dosyasını ve docs/TASARIM.md oku. AGENTS.md kurallarına uy. Varsa docs/STATE.md'ye bak. Önce en fazla 15 maddelik plan çıkar ve onayımı bekle. Onaydan sonra sırayla uygula, testleri çalıştır, biten kutuları [x] yap, commit at ve STATE.md'ye en fazla 20 satır özet ekle. Faz dışına çıkma.`

**Bağımlılık:** Faz 5, 6

- [ ] Sayaç ve alt sayaç ağacı (elektrik, su, gaz), bölge ve kat bağlantısı
- [ ] Veri girişi: elle, CSV, API/IoT adaptörü, pilot için simülatör
- [ ] Eksik veri, sayaç sıfırlanması ve çarpan yönetimi
- [ ] Normalizasyon: doluluk, hava, işletme saati, mevsimsellik
- [ ] Açıklanabilir baz çizgi (önce basit regresyon) ve güven aralığı
- [ ] Anomali alarmı → **doğrulama görevi** → saha notu/fotoğraf → gerçek kaçak veya yanlış alarm
- [ ] Ana sayaç ile alt sayaç toplamı farkı
- [ ] Gece tarifesine yük kaydırma planı ve tahmini tasarruf
- [ ] Düşük dolulukta boş kat kapatma önerisi (mevcut rezervasyonları etkilemeden, onaylı)
- [ ] Doğrulanan tasarrufun TL karşılığı

**Kabul:** Simüle su kaçağı yakalanıyor ve görev açılıyor; yüksek dolulukta yanlış alarm üretmiyor.

## Bu fazın "bitti" kontrolü
- [ ] Kabul kriteri gösterilebiliyor
- [ ] Tenant izolasyonu ve yetki testleri geçiyor
- [ ] Kritik işlemler audit log'da
- [ ] Mobil, tablet ve klavye kontrolü yapıldı
- [ ] Boş, hata ve yükleniyor durumları var
- [ ] Seed verisi güncellendi
- [ ] `docs/STATE.md` yazıldı, commit atıldı
