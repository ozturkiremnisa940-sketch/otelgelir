# FAZ 6: Modül 1B, Ön büro, housekeeping, gece denetimi

> **Antigravity komutu:** `faz-06-pms-onburo-housekeeping-gece-denetimi/README.md dosyasını ve docs/TASARIM.md oku. AGENTS.md kurallarına uy. Varsa docs/STATE.md'ye bak. Önce en fazla 15 maddelik plan çıkar ve onayımı bekle. Onaydan sonra sırayla uygula, testleri çalıştır, biten kutuları [x] yap, commit at ve STATE.md'ye en fazla 20 satır özet ekle. Faz dışına çıkma.`

**Bağımlılık:** Faz 5

- [ ] Check-in: oda atama, kimlik bilgisi, depozito, erken giriş
- [ ] Check-out: folio bakiyesi kontrolü (Faz 7 arayüzüyle), geç çıkış
- [ ] Walk-in, oda değiştirme, konaklama uzatma
- [ ] Kimlik Bildirme Sistemi (KBS) için veri hazırlama ve gönderim adaptörü
- [ ] Oda durumları: temiz, kirli, denetlendi, arızalı, kapalı
- [ ] Housekeeping mobil panosu: görev atama, öncelik, fotoğraflı arıza
- [ ] Teknik servis iş emri; kapalı oda satılabilir envanterden düşer
- [ ] Kayıp eşya kaydı
- [ ] **Gece denetimi:** açık işlemler kontrolü, oda ücreti tahakkuku, no-show işleme, iş günü kapatma; yarıda kalırsa güvenle tekrar çalışır
- [ ] Resepsiyon ana sayfası

**Kabul:** Rezervasyondan çıkışa uçtan uca test geçiyor; gece denetimi iki kez çalışsa da çift kayıt yok.

## Bu fazın "bitti" kontrolü
- [ ] Kabul kriteri gösterilebiliyor
- [ ] Tenant izolasyonu ve yetki testleri geçiyor
- [ ] Kritik işlemler audit log'da
- [ ] Mobil, tablet ve klavye kontrolü yapıldı
- [ ] Boş, hata ve yükleniyor durumları var
- [ ] Seed verisi güncellendi
- [ ] `docs/STATE.md` yazıldı, commit atıldı
