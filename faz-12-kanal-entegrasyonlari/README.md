# FAZ 12: Modül 3, Kanal ve rezervasyon entegrasyonları

> **Antigravity komutu:** `faz-12-kanal-entegrasyonlari/README.md dosyasını ve docs/TASARIM.md oku. AGENTS.md kurallarına uy. Varsa docs/STATE.md'ye bak. Önce en fazla 15 maddelik plan çıkar ve onayımı bekle. Onaydan sonra sırayla uygula, testleri çalıştır, biten kutuları [x] yap, commit at ve STATE.md'ye en fazla 20 satır özet ekle. Faz dışına çıkma.`

**Bağımlılık:** Faz 5, 11

- [ ] Ortak kanal adaptörü arayüzü + gerçekçi simülatör
- [ ] Tek channel manager ile başla; doğrudan OTA sertifikasyonlarını sonraya bırak
- [ ] Oda tipi ve fiyat planı eşleme ekranı
- [ ] Dışa: envanter, fiyat, kısıt (stop sell, min LOS)
- [ ] İçe: yeni, değişiklik, iptal; imza doğrulama, mükerrer ve sıra dışı mesaj yönetimi
- [ ] Kuyruk, artan beklemeli tekrar, hata kuyruğu, elle yeniden gönderme
- [ ] Periyodik mutabakat: kanal ile PMS farkı
- [ ] Web rezervasyon motoru: mobil, TR/EN, fiyat dökümü, KVKK metni, ödeme adaptörü
- [ ] Kanal sağlık panosu ve komisyon sonrası net gelir

**Kabul:** Aynı mesaj 5 kez gelse tek rezervasyon; kesinti sonrası senkron kendini toparlıyor.

## Bu fazın "bitti" kontrolü
- [ ] Kabul kriteri gösterilebiliyor
- [ ] Tenant izolasyonu ve yetki testleri geçiyor
- [ ] Kritik işlemler audit log'da
- [ ] Mobil, tablet ve klavye kontrolü yapıldı
- [ ] Boş, hata ve yükleniyor durumları var
- [ ] Seed verisi güncellendi
- [ ] `docs/STATE.md` yazıldı, commit atıldı
