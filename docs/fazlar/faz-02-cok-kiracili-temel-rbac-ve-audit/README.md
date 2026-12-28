# FAZ 2: Çok kiracılı temel, kimlik, yetki, denetim izi

> **Antigravity komutu:** `faz-02-cok-kiracili-temel-rbac-ve-audit/README.md dosyasını oku. AGENTS.md kurallarına uy. Varsa docs/STATE.md'ye bak. Önce en fazla 15 maddelik plan çıkar ve onayımı bekle. Onaydan sonra sırayla uygula, testleri çalıştır, biten kutuları [x] yap, commit at ve STATE.md'ye en fazla 20 satır özet ekle. Faz dışına çıkma.`

**Amaç:** Sonradan eklenmesi en pahalı olan temeli ilk günden kurmak.
**Bağımlılık:** Faz 1

### Hiyerarşi ve veri modeli

- [x] `platform` (SaaS sağlayıcı) → `tenant` (işletme grubu) → `property` (otel) → `department` → `user`
- [x] `membership(user, tenant, property, role)`: bir kullanıcı farklı otellerde farklı rol alabilir
- [x] `property_settings`: saat dilimi, para birimi, dil, vergi, yuvarlama, check-in/out saati, iş günü kapanışı
- [x] Ortak alanlar: `id (UUID)`, `tenant_id`, `property_id`, `created_at/by`, `updated_at`, `version`
- [x] Kiracı kimliğini içeren bileşik yabancı anahtarlar ve indeksler

### Tenant izolasyonu

- [x] Her istekte bağlam çözümleyici: oturum → üyelik → aktif tesis
- [x] İstemciden gelen `tenant_id`'ye asla güvenme
- [x] RLS politikaları; transaction içinde oturum değişkeni; uygulama DB kullanıcısı RLS'i atlayamaz
- [x] Arka plan işleri, cache anahtarları, dosya yolları ve raporlar da kiracı kapsamlı
- [x] Platform yöneticisi ayrı panel ve ayrı yetki alanı; otel verisine erişim gerekçeli, süreli ve loglu

### Kimlik ve güvenlik

- [x] E-posta + parola, TOTP MFA (yönetici ve muhasebede zorunlu), kurtarma kodları
- [x] Oturum listesi, uzaktan çıkış, hız sınırı, kilitleme
- [x] Davet, parola sıfırlama, hesap pasifleştirme
- [x] Vardiyada ortak cihaz için PIN ile hızlı kullanıcı değişimi (yalnızca kayıtlı cihazda)

### RBAC + ABAC

- [x] İzin adı: `modül.kaynak.eylem` (ör. `folio.charge.override`)
- [x] Hazır rol şablonları + tesise özel rol
- [x] ABAC koşulları: tutar limiti, departman, vardiya, tesis
- [x] Tek `can(user, action, resource)` fonksiyonu; her uç noktada zorunlu

### Audit log ve altyapı

- [x] Yalnızca ekleme yapılan audit tablosu: kim, ne, ne zaman, nereden, önce/sonra, gerekçe
- [x] Kayıtları zincirleme hash ile kurcalamaya karşı izlenebilir yap
- [x] Ortak idempotency ara katmanı ve optimistic locking yardımcıları
- [x] Outbox tablosu (modüller arası olaylar)
- [x] `Money` ve `BusinessDate` yardımcıları

### Testler

- [x] 2 kiracı, 3 otel seed verisi
- [x] Her tablo için "A kiracısı B'yi okuyamaz/yazamaz" testi (otomatik)
- [x] Rol-izin matris testi, idempotency ve sürüm çakışması testi

**Kabul:** İzolasyon testleri %100 geçiyor; RLS'siz tablo CI'ı kırıyor.

## Bu fazın "bitti" kontrolü

- [x] Kabul kriteri gösterilebiliyor
- [x] Tenant izolasyonu ve yetki testleri geçiyor
- [x] Kritik işlemler audit log'da
- [x] Mobil, tablet ve klavye kontrolü yapıldı
- [x] Boş, hata ve yükleniyor durumları var
- [x] Seed verisi güncellendi
- [x] `docs/STATE.md` yazıldı, commit atıldı
