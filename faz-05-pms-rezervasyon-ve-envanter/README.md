# FAZ 5: Modül 1A, PMS oda envanteri ve rezervasyon

> **Antigravity komutu:** `faz-05-pms-rezervasyon-ve-envanter/README.md dosyasını ve docs/TASARIM.md oku. AGENTS.md kurallarına uy. Varsa docs/STATE.md'ye bak. Önce en fazla 15 maddelik plan çıkar ve onayımı bekle. Onaydan sonra sırayla uygula, testleri çalıştır, biten kutuları [x] yap, commit at ve STATE.md'ye en fazla 20 satır özet ekle. Faz dışına çıkma.`

**Amaç:** Tüm gelir verisinin doğduğu çekirdek.
**Bağımlılık:** Faz 4

### Envanter
- [ ] Oda tipi, fiziksel oda, özellik, kat, bölge
- [ ] Tarih bazlı: fiziksel, bakım/kapalı, satılabilir, satılan, overbooking limiti
- [ ] Aynı odaya çakışan atamayı veritabanı kısıtıyla engelle
- [ ] Eşzamanlı rezervasyonda envanter kilidi

### Rezervasyon
- [ ] Durumlar: opsiyonlu, onaylı, konaklıyor, çıkış yaptı, iptal, no-show
- [ ] Kanal, segment, oda tipi, LOS, kişi sayısı, fiyat planı, gecelik fiyat dökümü
- [ ] İptal ve no-show politikası, depozito
- [ ] Grup rezervasyonu ve blok oda
- [ ] Misafir profili, konaklama geçmişi, mükerrer kayıt birleştirme, KVKK rıza kaydı
- [ ] Rezervasyon değişiklik geçmişi (pickup hesabı bunu kullanacak)

### Arayüz
- [ ] Tape chart: sürükle-bırak taşıma, uzatma, sürüklemenin klavye alternatifi
- [ ] 3 adımda yeni rezervasyon
- [ ] Geliş, gidiş, içeride listeleri

**Kabul:** 100 eşzamanlı istekte satış sınırı hiç aşılmıyor.

## Bu fazın "bitti" kontrolü
- [ ] Kabul kriteri gösterilebiliyor
- [ ] Tenant izolasyonu ve yetki testleri geçiyor
- [ ] Kritik işlemler audit log'da
- [ ] Mobil, tablet ve klavye kontrolü yapıldı
- [ ] Boş, hata ve yükleniyor durumları var
- [ ] Seed verisi güncellendi
- [ ] `docs/STATE.md` yazıldı, commit atıldı
