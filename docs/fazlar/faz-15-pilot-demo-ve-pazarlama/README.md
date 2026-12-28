# FAZ 15: Pilot, demo ve pazarlama

> **Antigravity komutu:** `faz-15-pilot-demo-ve-pazarlama/README.md dosyasını ve docs/TASARIM.md oku. AGENTS.md kurallarına uy. Varsa docs/STATE.md'ye bak. Önce en fazla 15 maddelik plan çıkar ve onayımı bekle. Onaydan sonra sırayla uygula, testleri çalıştır, biten kutuları [x] yap, commit at ve STATE.md'ye en fazla 20 satır özet ekle. Faz dışına çıkma.`

**Bağımlılık:** Faz 14

- [x] Tanıtım sitesi: değer vaadi, 9 modül, ekran görüntüleri, demo talebi
- [x] 12 aylık gerçekçi demo verisi ve tek tuşla sıfırlama
- [x] Rol bazlı ilk kullanım turu ve kullanım kılavuzu
- [x] Pilot öncesi başlangıç ölçümü: fire oranı, enerji/dolu oda, ADR, RevPAR, kapanış süresi
- [x] Paralel çalışma, geri dönüş planı, pilot geri bildirimi
- [x] Paketler: Temel (PMS, POS, Yönetim), Pro (+F&B, Finans, Kanal), Kurumsal (+RMS, Enerji, çoklu tesis)
- [x] Yatırım getirisi hesaplayıcısı (varsayımlar açıkça yazılı)

### 7 dakikalık sunum senaryosu

1. Genel müdür ekranı: "Ciro yüksek, peki kâr nerede?"
2. Telefondan yeni rezervasyon, takvimde anında görünür
3. Doluluk artar, RMS öneri verir, "neden?" açılır, onaylanır
4. Restoranda satış odaya yazılır; stok ve folio aynı anda değişir
5. Sayımda eksik et: sapma alarmı
6. Gece su tüketimi artar: doğrulama görevi
7. Net kâr köprüsünde hepsinin etkisi
8. Başka otelin kullanıcısı bu verileri göremez

## Bu fazın "bitti" kontrolü

- [x] Kabul kriteri gösterilebiliyor
- [x] Tenant izolasyonu ve yetki testleri geçiyor
- [x] Kritik işlemler audit log'da
- [x] Mobil, tablet ve klavye kontrolü yapıldı
- [x] Boş, hata ve yükleniyor durumları var
- [x] Seed verisi güncellendi
- [x] `docs/STATE.md` yazıldı, commit atıldı
