# FAZ 3: Tasarım sistemi ve uygulama kabuğu

> **Antigravity komutu:** `faz-03-tasarim-sistemi-ve-kabuk/README.md dosyasını ve docs/TASARIM.md oku. AGENTS.md kurallarına uy. Varsa docs/STATE.md'ye bak. Önce en fazla 15 maddelik plan çıkar ve onayımı bekle. Onaydan sonra sırayla uygula, testleri çalıştır, biten kutuları [x] yap, commit at ve STATE.md'ye en fazla 20 satır özet ekle. Faz dışına çıkma.`

**Amaç:** 9 modülün kullanacağı zengin ve tutarlı arayüzü bir kez üretmek.
**Bağımlılık:** Faz 2

- [x] docs/TASARIM.md renklerini CSS değişkeni yap; açık ve koyu tema
- [x] Daraltılabilir yan menü, üst bar, tesis değiştirici, iş günü göstergesi
- [x] Komut paleti (Ctrl+K): misafir, oda, rezervasyon, sayfa arama
- [x] Bileşenler: KPI kartı, veri tablosu, filtre çubuğu, durum rozeti, yan panel, onay penceresi, gerekçe penceresi, zaman çizelgesi, boş durum, iskelet yükleyici, bildirim
- [x] Grafik teması: çizgi, sütun, şelale, ısı haritası
- [x] Rol bazlı ana sayfa yerleşimi: resepsiyon, mutfak, muhasebe, yönetici
- [x] Mobil alt menü, tablet yerleşimi, en az 44 px dokunma hedefi
- [x] Klavye erişimi, görünür odak, ARIA, azaltılmış hareket desteği (WCAG 2.2 AA)
- [x] i18n ve yerel para/tarih biçimleri
- [x] `/ui-kit` vitrin sayfası

**Kabul:** 360, 768, 1440 px'te taşma yok; axe taramasında kritik hata yok.

## Bu fazın "bitti" kontrolü

- [x] Kabul kriteri gösterilebiliyor
- [x] Tenant izolasyonu ve yetki testleri geçiyor
- [x] Kritik işlemler audit log'da
- [x] Mobil, tablet ve klavye kontrolü yapıldı
- [x] Boş, hata ve yükleniyor durumları var
- [x] Seed verisi güncellendi
- [x] `docs/STATE.md` yazıldı, commit atıldı
