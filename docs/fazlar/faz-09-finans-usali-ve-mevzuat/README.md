# FAZ 9: Modül 6, Finans, USALI ve Türkiye uyumu

> **Antigravity komutu:** `faz-09-finans-usali-ve-mevzuat/README.md dosyasını ve docs/TASARIM.md oku. AGENTS.md kurallarına uy. Varsa docs/STATE.md'ye bak. Önce en fazla 15 maddelik plan çıkar ve onayımı bekle. Onaydan sonra sırayla uygula, testleri çalıştır, biten kutuları [x] yap, commit at ve STATE.md'ye en fazla 20 satır özet ekle. Faz dışına çıkma.`

**Bağımlılık:** Faz 7, 8

- [x] Hesap planı, masraf merkezi, dönem, çift taraflı yevmiye
- [x] Satış, tahsilat, mal kabul olaylarından otomatik fiş
- [x] Kasa, banka, cari, yaşlandırma raporu
- [x] Alış/satış faturası, tahakkuk, masraf, onaylı ödeme
- [x] Banka ekstresi içe aktarma ve mutabakat ekranı
- [x] Dönem kilidi
- [x] Bütçe ve gerçekleşen karşılaştırması
- [x] USALI hesap ve rapor eşleme editörü (departman kârı, dağıtılmamış gider, GOP)
- [x] KDV, konaklama vergisi ve stopaj: tarih geçerlilikli kural tablosu
- [x] e-Fatura / e-Arşiv: özel entegratör adaptörü, durum takibi, tekrar deneme (önce test ortamı)
- [x] e-Defter için muhasebe yazılımına/entegratöre aktarım
- [x] KVKK: aydınlatma, rıza, erişim/silme talebi, anonimleştirme, saklama takvimi
- [x] Yasal saklaması süren kaydı silme talebinden koru

> Vergi ve mevzuat kuralları canlıya çıkmadan mali müşavir ve hukuk danışmanına onaylatılır.

**Kabul:** Mizan dengede; rapor satırından kaynak işleme kadar inilebiliyor.

## Bu fazın "bitti" kontrolü

- [x] Kabul kriteri gösterilebiliyor
- [x] Tenant izolasyonu ve yetki testleri geçiyor
- [x] Kritik işlemler audit log'da
- [x] Mobil, tablet ve klavye kontrolü yapıldı
- [x] Boş, hata ve yükleniyor durumları var
- [x] Seed verisi güncellendi
- [x] `docs/STATE.md` yazıldı, commit atıldı
