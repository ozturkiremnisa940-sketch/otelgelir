# FAZ 2: Çok kiracılı temel, kimlik, yetki, denetim izi

> **Antigravity komutu:** `faz-02-cok-kiracili-temel-rbac-ve-audit/README.md dosyasını oku. AGENTS.md kurallarına uy. Varsa docs/STATE.md'ye bak. Önce en fazla 15 maddelik plan çıkar ve onayımı bekle. Onaydan sonra sırayla uygula, testleri çalıştır, biten kutuları [x] yap, commit at ve STATE.md'ye en fazla 20 satır özet ekle. Faz dışına çıkma.`

**Amaç:** Sonradan eklenmesi en pahalı olan temeli ilk günden kurmak.
**Bağımlılık:** Faz 1

### Hiyerarşi ve veri modeli
- [ ] `platform` (SaaS sağlayıcı) → `tenant` (işletme grubu) → `property` (otel) → `department` → `user`
- [ ] `membership(user, tenant, property, role)`: bir kullanıcı farklı otellerde farklı rol alabilir
- [ ] `property_settings`: saat dilimi, para birimi, dil, vergi, yuvarlama, check-in/out saati, iş günü kapanışı
- [ ] Ortak alanlar: `id (UUID)`, `tenant_id`, `property_id`, `created_at/by`, `updated_at`, `version`
- [ ] Kiracı kimliğini içeren bileşik yabancı anahtarlar ve indeksler

### Tenant izolasyonu
- [ ] Her istekte bağlam çözümleyici: oturum → üyelik → aktif tesis
- [ ] İstemciden gelen `tenant_id`'ye asla güvenme
- [ ] RLS politikaları; transaction içinde oturum değişkeni; uygulama DB kullanıcısı RLS'i atlayamaz
- [ ] Arka plan işleri, cache anahtarları, dosya yolları ve raporlar da kiracı kapsamlı
- [ ] Platform yöneticisi ayrı panel ve ayrı yetki alanı; otel verisine erişim gerekçeli, süreli ve loglu

### Kimlik ve güvenlik
- [ ] E-posta + parola, TOTP MFA (yönetici ve muhasebede zorunlu), kurtarma kodları
- [ ] Oturum listesi, uzaktan çıkış, hız sınırı, kilitleme
- [ ] Davet, parola sıfırlama, hesap pasifleştirme
- [ ] Vardiyada ortak cihaz için PIN ile hızlı kullanıcı değişimi (yalnızca kayıtlı cihazda)

### RBAC + ABAC
- [ ] İzin adı: `modül.kaynak.eylem` (ör. `folio.charge.override`)
- [ ] Hazır rol şablonları + tesise özel rol
- [ ] ABAC koşulları: tutar limiti, departman, vardiya, tesis
- [ ] Tek `can(user, action, resource)` fonksiyonu; her uç noktada zorunlu

### Audit log ve altyapı
- [ ] Yalnızca ekleme yapılan audit tablosu: kim, ne, ne zaman, nereden, önce/sonra, gerekçe
- [ ] Kayıtları zincirleme hash ile kurcalamaya karşı izlenebilir yap
- [ ] Ortak idempotency ara katmanı ve optimistic locking yardımcıları
- [ ] Outbox tablosu (modüller arası olaylar)
- [ ] `Money` ve `BusinessDate` yardımcıları

### Testler
- [ ] 2 kiracı, 3 otel seed verisi
- [ ] Her tablo için "A kiracısı B'yi okuyamaz/yazamaz" testi (otomatik)
- [ ] Rol-izin matris testi, idempotency ve sürüm çakışması testi

**Kabul:** İzolasyon testleri %100 geçiyor; RLS'siz tablo CI'ı kırıyor.

## Bu fazın "bitti" kontrolü
- [ ] Kabul kriteri gösterilebiliyor
- [ ] Tenant izolasyonu ve yetki testleri geçiyor
- [ ] Kritik işlemler audit log'da
- [ ] Mobil, tablet ve klavye kontrolü yapıldı
- [ ] Boş, hata ve yükleniyor durumları var
- [ ] Seed verisi güncellendi
- [ ] `docs/STATE.md` yazıldı, commit atıldı
