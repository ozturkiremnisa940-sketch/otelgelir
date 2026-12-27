# FAZ 13: Modül 8, Yönetim dashboard

> **Antigravity komutu:** `faz-13-yonetim-dashboard/README.md dosyasını ve docs/TASARIM.md oku. AGENTS.md kurallarına uy. Varsa docs/STATE.md'ye bak. Önce en fazla 15 maddelik plan çıkar ve onayımı bekle. Onaydan sonra sırayla uygula, testleri çalıştır, biten kutuları [x] yap, commit at ve STATE.md'ye en fazla 20 satır özet ekle. Faz dışına çıkma.`

**Bağımlılık:** Faz 7–11

- [ ] OCC, ADR, RevPAR, TRevPAR, GOP, GOPPAR
- [ ] Bugün, MTD, YTD, geçen yıl, bütçe karşılaştırması
- [ ] **Net kâr mutabakat köprüsü:** gelir → departman giderleri → dağıtılmamış giderler → GOP → yönetim ücreti, kira, sigorta → EBITDA → amortisman → faiz → vergi → net kâr
- [ ] Her basamakta neyin dahil olduğu açıklaması ve kaynak kayda iniş
- [ ] "Kesinleşmiş" ve "tahmini" veriyi ayır (dönem kapanmadan uyarı)
- [ ] Kaçak radarı: stok sapması, enerji anomalisi, iptal/override yoğunluğu, kasa farkı
- [ ] Çoklu tesis karşılaştırma ve para birimi dönüşümü
- [ ] PDF/Excel dışa aktarma, zamanlanmış yönetici e-postası
- [ ] Yönetici ana sayfası (telefonda tek bakışta)

**Kabul:** Dashboard rakamları finans raporlarıyla birebir aynı.

## Bu fazın "bitti" kontrolü
- [ ] Kabul kriteri gösterilebiliyor
- [ ] Tenant izolasyonu ve yetki testleri geçiyor
- [ ] Kritik işlemler audit log'da
- [ ] Mobil, tablet ve klavye kontrolü yapıldı
- [ ] Boş, hata ve yükleniyor durumları var
- [ ] Seed verisi güncellendi
- [ ] `docs/STATE.md` yazıldı, commit atıldı
