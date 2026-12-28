# FAZ 11: Modül 2, RMS (gelir yönetimi)

> **Antigravity komutu:** `faz-11-rms-gelir-yonetimi/README.md dosyasını ve docs/TASARIM.md oku. AGENTS.md kurallarına uy. Varsa docs/STATE.md'ye bak. Önce en fazla 15 maddelik plan çıkar ve onayımı bekle. Onaydan sonra sırayla uygula, testleri çalıştır, biten kutuları [x] yap, commit at ve STATE.md'ye en fazla 20 satır özet ekle. Faz dışına çıkma.`

**Bağımlılık:** Faz 5, 6 (gerçek veya seed geçmiş veri)

### Veri ve metrikler

- [x] Günlük envanter ve rezervasyon anlık görüntüleri
- [x] OCC, ADR, RevPAR, LOS, iptal, no-show; kanal, segment, oda tipi kırılımı
- [x] Son 3 saat ve 24 saat net pickup, pace, booking velocity
- [x] Rakip fiyatı (yalnızca izinli kaynak; yoksa elle giriş), etkinlik ve tatil takvimi
- [x] Değişken maliyet, komisyon, vergi → net taban fiyat
- [x] Talep tahmini: önce geçmiş + pickup modeli; hata ölçümü (MAPE) görünür

### Başlangıç kuralları (tesis bazında ayarlanabilir)

| Koşul                          | Öneri                                          |
| ------------------------------ | ---------------------------------------------- |
| >10 gün ve doluluk >%60        | +%15                                           |
| ≤3 gün ve doluluk >%85         | +%40–60, tavan aşılmaz                         |
| ≤2 gün ve doluluk <%30         | Kontrollü indirim veya kahvaltı/minibar paketi |
| Son 3 saatte net pickup ≥5 oda | Alarm + %20 öneri                              |

- [x] Kural önceliği: aynı tarihe birden çok kural uyarsa oranlar **toplanmaz**; öncelikli kural seçilir
- [x] Sıra: manuel kilit/blackout → kural → adım ve günlük değişim limiti → min/max → yuvarlama
- [x] Günlük limit yüksek artışı kırparsa ekranda belirt ("öneri %40, limit nedeniyle %20")
- [x] Eşik sınır değerleri için testler (tam 10 gün, tam %60 vb.)

### Onay ve güvenlik

- [x] İlk sürümde **yetkili onayı olmadan fiyat gönderilmez**
- [x] Geri alma, idempotency, optimistic locking, tam denetim izi
- [x] Onay anında veri değiştiyse öneriyi yeniden hesaplat
- [x] Kişisel veya hassas veriye dayalı fiyat yok
- [x] A/B veya kontrollü dönem deneyi; etki ölçülmeden tam otomasyon yok

### Arayüz

- [x] 90 günlük ısı takvimi, pickup eğrisi, rakip karşılaştırması
- [x] "Neden bu fiyat?": girdiler, tetiklenen kural, limitler, tahmini gelir etkisi
- [x] Toplu onay ve fiyat simülatörü

**Kabul:** Her öneri açıklanabiliyor, geri alınabiliyor ve hiçbiri sınır dışına çıkmıyor.

## Bu fazın "bitti" kontrolü

- [x] Kabul kriteri gösterilebiliyor
- [x] Tenant izolasyonu ve yetki testleri geçiyor
- [x] Kritik işlemler audit log'da
- [x] Mobil, tablet ve klavye kontrolü yapıldı
- [x] Boş, hata ve yükleniyor durumları var
- [x] Seed verisi güncellendi
- [x] `docs/STATE.md` yazıldı, commit atıldı
