# FAZ 3: Tasarım sistemi ve uygulama kabuğu

> **Antigravity komutu:** `faz-03-tasarim-sistemi-ve-kabuk/README.md dosyasını ve docs/TASARIM.md oku. AGENTS.md kurallarına uy. Varsa docs/STATE.md'ye bak. Önce en fazla 15 maddelik plan çıkar ve onayımı bekle. Onaydan sonra sırayla uygula, testleri çalıştır, biten kutuları [x] yap, commit at ve STATE.md'ye en fazla 20 satır özet ekle. Faz dışına çıkma.`

**Amaç:** 9 modülün kullanacağı zengin ve tutarlı arayüzü bir kez üretmek.
**Bağımlılık:** Faz 2

- [ ] docs/TASARIM.md renklerini CSS değişkeni yap; açık ve koyu tema
- [ ] Daraltılabilir yan menü, üst bar, tesis değiştirici, iş günü göstergesi
- [ ] Komut paleti (Ctrl+K): misafir, oda, rezervasyon, sayfa arama
- [ ] Bileşenler: KPI kartı, veri tablosu, filtre çubuğu, durum rozeti, yan panel, onay penceresi, gerekçe penceresi, zaman çizelgesi, boş durum, iskelet yükleyici, bildirim
- [ ] Grafik teması: çizgi, sütun, şelale, ısı haritası
- [ ] Rol bazlı ana sayfa yerleşimi: resepsiyon, mutfak, muhasebe, yönetici
- [ ] Mobil alt menü, tablet yerleşimi, en az 44 px dokunma hedefi
- [ ] Klavye erişimi, görünür odak, ARIA, azaltılmış hareket desteği (WCAG 2.2 AA)
- [ ] i18n ve yerel para/tarih biçimleri
- [ ] `/ui-kit` vitrin sayfası

**Kabul:** 360, 768, 1440 px'te taşma yok; axe taramasında kritik hata yok.

## Bu fazın "bitti" kontrolü
- [ ] Kabul kriteri gösterilebiliyor
- [ ] Tenant izolasyonu ve yetki testleri geçiyor
- [ ] Kritik işlemler audit log'da
- [ ] Mobil, tablet ve klavye kontrolü yapıldı
- [ ] Boş, hata ve yükleniyor durumları var
- [ ] Seed verisi güncellendi
- [ ] `docs/STATE.md` yazıldı, commit atıldı
