# FAZ 11: Modül 2, RMS (gelir yönetimi)

> **Antigravity komutu:** `faz-11-rms-gelir-yonetimi/README.md dosyasını ve docs/TASARIM.md oku. AGENTS.md kurallarına uy. Varsa docs/STATE.md'ye bak. Önce en fazla 15 maddelik plan çıkar ve onayımı bekle. Onaydan sonra sırayla uygula, testleri çalıştır, biten kutuları [x] yap, commit at ve STATE.md'ye en fazla 20 satır özet ekle. Faz dışına çıkma.`

**Bağımlılık:** Faz 5, 6 (gerçek veya seed geçmiş veri)

### Veri ve metrikler
- [ ] Günlük envanter ve rezervasyon anlık görüntüleri
- [ ] OCC, ADR, RevPAR, LOS, iptal, no-show; kanal, segment, oda tipi kırılımı
- [ ] Son 3 saat ve 24 saat net pickup, pace, booking velocity
- [ ] Rakip fiyatı (yalnızca izinli kaynak; yoksa elle giriş), etkinlik ve tatil takvimi
- [ ] Değişken maliyet, komisyon, vergi → net taban fiyat
- [ ] Talep tahmini: önce geçmiş + pickup modeli; hata ölçümü (MAPE) görünür

### Başlangıç kuralları (tesis bazında ayarlanabilir)
| Koşul | Öneri |
|---|---|
| >10 gün ve doluluk >%60 | +%15 |
| ≤3 gün ve doluluk >%85 | +%40–60, tavan aşılmaz |
| ≤2 gün ve doluluk <%30 | Kontrollü indirim veya kahvaltı/minibar paketi |
| Son 3 saatte net pickup ≥5 oda | Alarm + %20 öneri |

- [ ] Kural önceliği: aynı tarihe birden çok kural uyarsa oranlar **toplanmaz**; öncelikli kural seçilir
- [ ] Sıra: manuel kilit/blackout → kural → adım ve günlük değişim limiti → min/max → yuvarlama
- [ ] Günlük limit yüksek artışı kırparsa ekranda belirt ("öneri %40, limit nedeniyle %20")
- [ ] Eşik sınır değerleri için testler (tam 10 gün, tam %60 vb.)

### Onay ve güvenlik
- [ ] İlk sürümde **yetkili onayı olmadan fiyat gönderilmez**
- [ ] Geri alma, idempotency, optimistic locking, tam denetim izi
- [ ] Onay anında veri değiştiyse öneriyi yeniden hesaplat
- [ ] Kişisel veya hassas veriye dayalı fiyat yok
- [ ] A/B veya kontrollü dönem deneyi; etki ölçülmeden tam otomasyon yok

### Arayüz
- [ ] 90 günlük ısı takvimi, pickup eğrisi, rakip karşılaştırması
- [ ] "Neden bu fiyat?": girdiler, tetiklenen kural, limitler, tahmini gelir etkisi
- [ ] Toplu onay ve fiyat simülatörü

**Kabul:** Her öneri açıklanabiliyor, geri alınabiliyor ve hiçbiri sınır dışına çıkmıyor.

## Bu fazın "bitti" kontrolü
- [ ] Kabul kriteri gösterilebiliyor
- [ ] Tenant izolasyonu ve yetki testleri geçiyor
- [ ] Kritik işlemler audit log'da
- [ ] Mobil, tablet ve klavye kontrolü yapıldı
- [ ] Boş, hata ve yükleniyor durumları var
- [ ] Seed verisi güncellendi
- [ ] `docs/STATE.md` yazıldı, commit atıldı
