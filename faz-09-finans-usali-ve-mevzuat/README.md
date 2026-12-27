# FAZ 9: Modül 6, Finans, USALI ve Türkiye uyumu

> **Antigravity komutu:** `faz-09-finans-usali-ve-mevzuat/README.md dosyasını ve docs/TASARIM.md oku. AGENTS.md kurallarına uy. Varsa docs/STATE.md'ye bak. Önce en fazla 15 maddelik plan çıkar ve onayımı bekle. Onaydan sonra sırayla uygula, testleri çalıştır, biten kutuları [x] yap, commit at ve STATE.md'ye en fazla 20 satır özet ekle. Faz dışına çıkma.`

**Bağımlılık:** Faz 7, 8

- [ ] Hesap planı, masraf merkezi, dönem, çift taraflı yevmiye
- [ ] Satış, tahsilat, mal kabul olaylarından otomatik fiş
- [ ] Kasa, banka, cari, yaşlandırma raporu
- [ ] Alış/satış faturası, tahakkuk, masraf, onaylı ödeme
- [ ] Banka ekstresi içe aktarma ve mutabakat ekranı
- [ ] Dönem kilidi
- [ ] Bütçe ve gerçekleşen karşılaştırması
- [ ] USALI hesap ve rapor eşleme editörü (departman kârı, dağıtılmamış gider, GOP)
- [ ] KDV, konaklama vergisi ve stopaj: tarih geçerlilikli kural tablosu
- [ ] e-Fatura / e-Arşiv: özel entegratör adaptörü, durum takibi, tekrar deneme (önce test ortamı)
- [ ] e-Defter için muhasebe yazılımına/entegratöre aktarım
- [ ] KVKK: aydınlatma, rıza, erişim/silme talebi, anonimleştirme, saklama takvimi
- [ ] Yasal saklaması süren kaydı silme talebinden koru

> Vergi ve mevzuat kuralları canlıya çıkmadan mali müşavir ve hukuk danışmanına onaylatılır.

**Kabul:** Mizan dengede; rapor satırından kaynak işleme kadar inilebiliyor.

## Bu fazın "bitti" kontrolü
- [ ] Kabul kriteri gösterilebiliyor
- [ ] Tenant izolasyonu ve yetki testleri geçiyor
- [ ] Kritik işlemler audit log'da
- [ ] Mobil, tablet ve klavye kontrolü yapıldı
- [ ] Boş, hata ve yükleniyor durumları var
- [ ] Seed verisi güncellendi
- [ ] `docs/STATE.md` yazıldı, commit atıldı
