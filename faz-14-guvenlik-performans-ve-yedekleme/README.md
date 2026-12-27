# FAZ 14: Güvenlik, performans, güvenilirlik

> **Antigravity komutu:** `faz-14-guvenlik-performans-ve-yedekleme/README.md dosyasını ve docs/TASARIM.md oku. AGENTS.md kurallarına uy. Varsa docs/STATE.md'ye bak. Önce en fazla 15 maddelik plan çıkar ve onayımı bekle. Onaydan sonra sırayla uygula, testleri çalıştır, biten kutuları [x] yap, commit at ve STATE.md'ye en fazla 20 satır özet ekle. Faz dışına çıkma.`

**Bağımlılık:** Tüm modüller (bu maddeler her fazda da gözetilir)

- [ ] Threat modeling (STRIDE) ve izolasyon sızma testi
- [ ] OWASP kontrolleri, güvenlik başlıkları, bağımlılık ve secret taraması
- [ ] Aktarımda ve beklemede şifreleme; secrets yöneticisi ve anahtar döndürme
- [ ] SLO başlangıç hedefi: kritik API p95 < 500 ms, erişilebilirlik %99,9
- [ ] k6 yük, soak ve stres testleri; indeks, cache, kuyruk; yatay ölçekleme
- [ ] Yedekleme, zaman noktasına dönüş, **restore tatbikatı**
- [ ] Hedef: RPO ≤ 15 dk, RTO ≤ 2 saat
- [ ] Log, metrik, trace, hata takibi, alarm
- [ ] Olay müdahale planı, KVKK ihlal bildirim adımları
- [ ] Veri sınıflandırma, sahiplik, saklama ve imha kayıtları

**Kabul:** Kritik açık yok; restore tatbikatı süresiyle birlikte raporlandı.

## Bu fazın "bitti" kontrolü
- [ ] Kabul kriteri gösterilebiliyor
- [ ] Tenant izolasyonu ve yetki testleri geçiyor
- [ ] Kritik işlemler audit log'da
- [ ] Mobil, tablet ve klavye kontrolü yapıldı
- [ ] Boş, hata ve yükleniyor durumları var
- [ ] Seed verisi güncellendi
- [ ] `docs/STATE.md` yazıldı, commit atıldı
