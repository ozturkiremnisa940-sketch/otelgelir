# FAZ 5: Modül 1A, PMS oda envanteri ve rezervasyon

> **Antigravity komutu:** `faz-05-pms-rezervasyon-ve-envanter/README.md dosyasını ve docs/TASARIM.md oku. AGENTS.md kurallarına uy. Varsa docs/STATE.md'ye bak. Önce en fazla 15 maddelik plan çıkar ve onayımı bekle. Onaydan sonra sırayla uygula, testleri çalıştır, biten kutuları [x] yap, commit at ve STATE.md'ye en fazla 20 satır özet ekle. Faz dışına çıkma.`

**Amaç:** Tüm gelir verisinin doğduğu çekirdek.
**Bağımlılık:** Faz 4

### Envanter

- [x] Oda tipi, fiziksel oda, özellik, kat, bölge
- [x] Tarih bazlı: fiziksel, bakım/kapalı, satılabilir, satılan, overbooking limiti
- [x] Aynı odaya çakışan atamayı veritabanı kısıtıyla engelle
- [x] Eşzamanlı rezervasyonda envanter kilidi

### Rezervasyon

- [x] Durumlar: opsiyonlu, onaylı, konaklıyor, çıkış yaptı, iptal, no-show
- [x] Kanal, segment, oda tipi, LOS, kişi sayısı, fiyat planı, gecelik fiyat dökümü
- [x] İptal ve no-show politikası, depozito
- [x] Grup rezervasyonu ve blok oda
- [x] Misafir profili, konaklama geçmişi, mükerrer kayıt birleştirme, KVKK rıza kaydı
- [x] Rezervasyon değişiklik geçmişi (pickup hesabı bunu kullanacak)

### Arayüz

- [x] Tape chart: sürükle-bırak taşıma, uzatma, sürüklemenin klavye alternatifi
- [x] 3 adımda yeni rezervasyon
- [x] Geliş, gidiş, içeride listeleri

**Kabul:** 100 eşzamanlı istekte satış sınırı hiç aşılmıyor.

## Bu fazın "bitti" kontrolü

- [x] Kabul kriteri gösterilebiliyor
- [x] Tenant izolasyonu ve yetki testleri geçiyor
- [x] Kritik işlemler audit log'da
- [x] Mobil, tablet ve klavye kontrolü yapıldı
- [x] Boş, hata ve yükleniyor durumları var
- [x] Seed verisi güncellendi
- [x] `docs/STATE.md` yazıldı, commit atıldı
