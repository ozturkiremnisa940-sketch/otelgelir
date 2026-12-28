# FAZ 13: Modül 8, Yönetim dashboard

> **Antigravity komutu:** `faz-13-yonetim-dashboard/README.md dosyasını ve docs/TASARIM.md oku. AGENTS.md kurallarına uy. Varsa docs/STATE.md'ye bak. Önce en fazla 15 maddelik plan çıkar ve onayımı bekle. Onaydan sonra sırayla uygula, testleri çalıştır, biten kutuları [x] yap, commit at ve STATE.md'ye en fazla 20 satır özet ekle. Faz dışına çıkma.`

**Bağımlılık:** Faz 7–11

- [x] OCC, ADR, RevPAR, TRevPAR, GOP, GOPPAR
- [x] Bugün, MTD, YTD, geçen yıl, bütçe karşılaştırması
- [x] **Net kâr mutabakat köprüsü:** gelir → departman giderleri → dağıtılmamış giderler → GOP → yönetim ücreti, kira, sigorta → EBITDA → amortisman → faiz → vergi → net kâr
- [x] Her basamakta neyin dahil olduğu açıklaması ve kaynak kayda iniş
- [x] "Kesinleşmiş" ve "tahmini" veriyi ayır (dönem kapanmadan uyarı)
- [x] Kaçak radarı: stok sapması, enerji anomalisi, iptal/override yoğunluğu, kasa farkı
- [x] Çoklu tesis karşılaştırma ve para birimi dönüşümü
- [x] PDF/Excel dışa aktarma, zamanlanmış yönetici e-postası
- [x] Yönetici ana sayfası (telefonda tek bakışta)

**Kabul:** Dashboard rakamları finans raporlarıyla birebir aynı.

## Bu fazın "bitti" kontrolü

- [x] Kabul kriteri gösterilebiliyor
- [x] Tenant izolasyonu ve yetki testleri geçiyor
- [x] Kritik işlemler audit log'da
- [x] Mobil, tablet ve klavye kontrolü yapıldı
- [x] Boş, hata ve yükleniyor durumları var
- [x] Seed verisi güncellendi
- [x] `docs/STATE.md` yazıldı, commit atıldı
