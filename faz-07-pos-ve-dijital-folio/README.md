# FAZ 7: Modül 4, POS ve dijital folio

> **Antigravity komutu:** `faz-07-pos-ve-dijital-folio/README.md dosyasını ve docs/TASARIM.md oku. AGENTS.md kurallarına uy. Varsa docs/STATE.md'ye bak. Önce en fazla 15 maddelik plan çıkar ve onayımı bekle. Onaydan sonra sırayla uygula, testleri çalıştır, biten kutuları [x] yap, commit at ve STATE.md'ye en fazla 20 satır özet ekle. Faz dışına çıkma.`

**Bağımlılık:** Faz 6

- [ ] Satış noktaları: restoran, bar, minibar, transfer, spa, ekstra hizmet
- [ ] Menü, kategori, seçenek, vergi grubu, fiyat
- [ ] Dokunmatik satış ekranı, masa, adisyon bölme/birleştirme, mutfak ekranı
- [ ] Odaya yazma (aktif konaklama ve limit doğrulaması)
- [ ] Folio: birden çok pencere (misafir/firma), aktarma, bölme
- [ ] Tahsilat: nakit, kart, havale, cari; kısmi ödeme; döviz ve kur kaydı
- [ ] Ödeme sağlayıcı adaptörü (kart verisi saklanmaz)
- [ ] İndirim/override: zorunlu gerekçe, limit üstünde onay
- [ ] İptal ve iade yalnızca ters kayıtla; orijinal kayıt değişmez
- [ ] Vardiya açma/kapama, kasa sayımı ve fark raporu
- [ ] `sale.posted` ve `sale.reversed` olayları (F&B ve finans dinler)
- [ ] Bağlantı koparsa bekleyen satış kuyruğu; idempotency ile çift kayıt engeli

**Kabul:** Folio toplamı her zaman hareketlerin toplamına eşit; kayıt silme yolu yok.

## Bu fazın "bitti" kontrolü
- [ ] Kabul kriteri gösterilebiliyor
- [ ] Tenant izolasyonu ve yetki testleri geçiyor
- [ ] Kritik işlemler audit log'da
- [ ] Mobil, tablet ve klavye kontrolü yapıldı
- [ ] Boş, hata ve yükleniyor durumları var
- [ ] Seed verisi güncellendi
- [ ] `docs/STATE.md` yazıldı, commit atıldı
