# FAZ 10: Modül 7, Enerji ve kayıp/kaçak

> **Antigravity komutu:** `faz-10-enerji-ve-kayip-kacak/README.md dosyasını ve docs/TASARIM.md oku. AGENTS.md kurallarına uy. Varsa docs/STATE.md'ye bak. Önce en fazla 15 maddelik plan çıkar ve onayımı bekle. Onaydan sonra sırayla uygula, testleri çalıştır, biten kutuları [x] yap, commit at ve STATE.md'ye en fazla 20 satır özet ekle. Faz dışına çıkma.`

**Bağımlılık:** Faz 5, 6

- [x] Sayaç ve alt sayaç ağacı (elektrik, su, gaz), bölge ve kat bağlantısı
- [x] Veri girişi: elle, CSV, API/IoT adaptörü, pilot için simülatör
- [x] Eksik veri, sayaç sıfırlanması ve çarpan yönetimi
- [x] Normalizasyon: doluluk, hava, işletme saati, mevsimsellik
- [x] Açıklanabilir baz çizgi (önce basit regresyon) ve güven aralığı
- [x] Anomali alarmı → **doğrulama görevi** → saha notu/fotoğraf → gerçek kaçak veya yanlış alarm
- [x] Ana sayaç ile alt sayaç toplamı farkı
- [x] Gece tarifesine yük kaydırma planı ve tahmini tasarruf
- [x] Düşük dolulukta boş kat kapatma önerisi (mevcut rezervasyonları etkilemeden, onaylı)
- [x] Doğrulanan tasarrufun TL karşılığı

**Kabul:** Simüle su kaçağı yakalanıyor ve görev açılıyor; yüksek dolulukta yanlış alarm üretmiyor.

## Bu fazın "bitti" kontrolü

- [x] Kabul kriteri gösterilebiliyor
- [x] Tenant izolasyonu ve yetki testleri geçiyor
- [x] Kritik işlemler audit log'da
- [x] Mobil, tablet ve klavye kontrolü yapıldı
- [x] Boş, hata ve yükleniyor durumları var
- [x] Seed verisi güncellendi
- [x] `docs/STATE.md` yazıldı, commit atıldı
