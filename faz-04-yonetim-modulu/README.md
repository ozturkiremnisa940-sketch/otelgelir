# FAZ 4: Modül 9, Yönetim

> **Antigravity komutu:** `faz-04-yonetim-modulu/README.md dosyasını ve docs/TASARIM.md oku. AGENTS.md kurallarına uy. Varsa docs/STATE.md'ye bak. Önce en fazla 15 maddelik plan çıkar ve onayımı bekle. Onaydan sonra sırayla uygula, testleri çalıştır, biten kutuları [x] yap, commit at ve STATE.md'ye en fazla 20 satır özet ekle. Faz dışına çıkma.`

**Amaç:** Diğer modüllerin kullanacağı kullanıcı, onay, bildirim ve ayar altyapısı.
**Bağımlılık:** Faz 2, 3

- [ ] Kullanıcı davet, listeleme, pasifleştirme, tesis-rol atama ekranı
- [ ] Görsel rol-izin matrisi
- [ ] Genel onay motoru: talep → onaylayıcı → onay/red → uygula; süre aşımı; kendi talebini onaylayamama
- [ ] Onay tipleri: fiyat, folio override, iade, sayım farkı, ödeme
- [ ] Bildirim merkezi: uygulama içi + e-posta; öncelik ve okundu durumu
- [ ] Audit log arama, filtre, önce/sonra karşılaştırma, dışa aktarma
- [ ] Tesis ayarları sihirbazı: oda tipleri, odalar, departmanlar, vergiler, politikalar
- [ ] Çoklu tesis özeti ve tesis kopyalama şablonu
- [ ] CSV ile içe aktarma (oda, ürün, cari), hata önizlemeli
- [ ] Platform paneli: kiracı açma, paket, modül aç/kapat, kullanım

**Kabul:** Yeni bir otel sadece arayüzden 30 dakikada kurulabiliyor.

## Bu fazın "bitti" kontrolü
- [ ] Kabul kriteri gösterilebiliyor
- [ ] Tenant izolasyonu ve yetki testleri geçiyor
- [ ] Kritik işlemler audit log'da
- [ ] Mobil, tablet ve klavye kontrolü yapıldı
- [ ] Boş, hata ve yükleniyor durumları var
- [ ] Seed verisi güncellendi
- [ ] `docs/STATE.md` yazıldı, commit atıldı
