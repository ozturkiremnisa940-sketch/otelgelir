# FAZ 7: Modül 4, POS ve dijital folio

> **Antigravity komutu:** `faz-07-pos-ve-dijital-folio/README.md dosyasını ve docs/TASARIM.md oku. AGENTS.md kurallarına uy. Varsa docs/STATE.md'ye bak. Önce en fazla 15 maddelik plan çıkar ve onayımı bekle. Onaydan sonra sırayla uygula, testleri çalıştır, biten kutuları [x] yap, commit at ve STATE.md'ye en fazla 20 satır özet ekle. Faz dışına çıkma.`

**Bağımlılık:** Faz 6

- [x] Satış noktaları: restoran, bar, minibar, transfer, spa, ekstra hizmet
- [x] Menü, kategori, seçenek, vergi grubu, fiyat
- [x] Dokunmatik satış ekranı, masa, adisyon bölme/birleştirme, mutfak ekranı
- [x] Odaya yazma (aktif konaklama ve limit doğrulaması)
- [x] Folio: birden çok pencere (misafir/firma), aktarma, bölme
- [x] Tahsilat: nakit, kart, havale, cari; kısmi ödeme; döviz ve kur kaydı
- [x] Ödeme sağlayıcı adaptörü (kart verisi saklanmaz)
- [x] İndirim/override: zorunlu gerekçe, limit üstünde onay
- [x] İptal ve iade yalnızca ters kayıtla; orijinal kayıt değişmez
- [x] Vardiya açma/kapama, kasa sayımı ve fark raporu
- [x] `sale.posted` ve `sale.reversed` olayları (F&B ve finans dinler)
- [x] Bağlantı koparsa bekleyen satış kuyruğu; idempotency ile çift kayıt engeli

**Kabul:** Folio toplamı her zaman hareketlerin toplamına eşit; kayıt silme yolu yok.

## Bu fazın "bitti" kontrolü

- [x] Kabul kriteri gösterilebiliyor
- [x] Tenant izolasyonu ve yetki testleri geçiyor
- [x] Kritik işlemler audit log'da
- [x] Mobil, tablet ve klavye kontrolü yapıldı
- [x] Boş, hata ve yükleniyor durumları var
- [x] Seed verisi güncellendi
- [x] `docs/STATE.md` yazıldı, commit atıldı
