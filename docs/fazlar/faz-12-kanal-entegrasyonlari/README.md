# FAZ 12: Modül 3, Kanal ve rezervasyon entegrasyonları

> **Antigravity komutu:** `faz-12-kanal-entegrasyonlari/README.md dosyasını ve docs/TASARIM.md oku. AGENTS.md kurallarına uy. Varsa docs/STATE.md'ye bak. Önce en fazla 15 maddelik plan çıkar ve onayımı bekle. Onaydan sonra sırayla uygula, testleri çalıştır, biten kutuları [x] yap, commit at ve STATE.md'ye en fazla 20 satır özet ekle. Faz dışına çıkma.`

**Bağımlılık:** Faz 5, 11

- [x] Ortak kanal adaptörü arayüzü + gerçekçi simülatör
- [x] Tek channel manager ile başla; doğrudan OTA sertifikasyonlarını sonraya bırak
- [x] Oda tipi ve fiyat planı eşleme ekranı
- [x] Dışa: envanter, fiyat, kısıt (stop sell, min LOS)
- [x] İçe: yeni, değişiklik, iptal; imza doğrulama, mükerrer ve sıra dışı mesaj yönetimi
- [x] Kuyruk, artan beklemeli tekrar, hata kuyruğu, elle yeniden gönderme
- [x] Periyodik mutabakat: kanal ile PMS farkı
- [x] Web rezervasyon motoru: mobil, TR/EN, fiyat dökümü, KVKK metni, ödeme adaptörü
- [x] Kanal sağlık panosu ve komisyon sonrası net gelir

**Kabul:** Aynı mesaj 5 kez gelse tek rezervasyon; kesinti sonrası senkron kendini toparlıyor.

## Bu fazın "bitti" kontrolü

- [x] Kabul kriteri gösterilebiliyor
- [x] Tenant izolasyonu ve yetki testleri geçiyor
- [x] Kritik işlemler audit log'da
- [x] Mobil, tablet ve klavye kontrolü yapıldı
- [x] Boş, hata ve yükleniyor durumları var
- [x] Seed verisi güncellendi
- [x] `docs/STATE.md` yazıldı, commit atıldı
