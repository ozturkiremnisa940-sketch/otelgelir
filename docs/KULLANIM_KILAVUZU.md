# Otel Yönetim Platformu (OtelOS) — Kullanım Kılavuzu

Bu kılavuz, **Otel Yönetim Platformu (OtelOS)** uygulamasının kurulumunu, temel arayüz özelliklerini, rol bazlı kullanımını ve tüm modüllerini adım adım açıklar.

---

## 1. Hızlı Başlangıç ve Erişim

### Geliştirme Sunucusunu Başlatma
Proje kök dizininde (`otel-platform-projesi/`) aşağıdaki komutu çalıştırın:

```bash
npm run dev
```

Tarayıcıdan `http://localhost:3000` adresini açın.

> **İsteğe Bağlı Veritabanı (PostgreSQL):**
> ```bash
> docker compose up -d
> npm run db:migrate
> ```

---

## 2. Arayüz ve Genel Kontroller (`AppShell`)

Uygulamanın tüm sayfalarında sol tarafta ana menü, üstte ise hızlı kontrol araçları yer alır:

- **Tesis (Property) Seçici:** Çok kiracılı (multi-tenant) yapı sayesinde yetkili olduğunuz oteller arasında geçiş yapabilirsiniz.
- **Komut Paleti (`Ctrl + K` / `Cmd + K`):** Klavyeden hızlıca sayfa ve işlem aramak için kullanılır.
- **Menü Daraltma / Genişletme:** Sol menüdeki `«` / `»` düğmesi ile menüyü daraltıp ekran alanını büyütebilirsiniz.
- **Tema ve Dil:** Açık/koyu tema geçişi ve çoklu dil desteği sunar.

---

## 3. Giriş ve Rol Bazlı Ana Ekran

### Giriş Ekranı (`/login`)
- **Şifre** veya **PIN** sekmesi ile giriş yöntemini seçerek oturum açabilirsiniz.
- Aktif oturumlarınızı `/sessions` sayfasından görüntüleyebilirsiniz.

### Rol Bazlı Ana Ekran (`/`)
Ana sayfada dört farklı operasyonel rol görünümü arasında geçiş yapabilirsiniz:
1. **Ön Büro (`FRONT_DESK`):** Günlük giriş/çıkışlar, oda durumları ve misafir bakiyeleri.
2. **POS Kasiyer (`POS_CASHIER`):** Restoran/bar satışları ve hızlı oda hesabına aktarım.
3. **Muhasebe (`ACCOUNTANT`):** Finansal özetler, açık bakiyeler ve USALI uyumlu kayıtlar.
4. **Otel / Tesis Müdürü (`PROPERTY_MANAGER`):** Tüm departmanların KPI özetleri, dikkat gerektiren uyarılar ve kârlılık göstergeleri.

Tablodaki bir rezervasyon satırına tıklandığında yan panel (`SidePanel`) açılarak detayları gösterir; kritik onaylarda gerekçe penceresi (`ReasonDialog`) üzerinden açıklama girilir.

---

## 4. Modüller ve Sayfalar

| Modül | Adres | Ne İşe Yarar? |
| :--- | :--- | :--- |
| **Yönetim Dashboard** | `/dashboard` | Genel müdür bakış açısıyla ciro, doluluk, kârlılık ve departman performansını özetler. |
| **PMS (Rezervasyon & Envanter)** | `/pms` | Oda envanteri, rezervasyon takvimi, yeni rezervasyon oluşturma ve müsaitlik takibi. |
| **Ön Büro (Front Desk)** | `/front-desk` | Check-in / check-out işlemleri, housekeeping (oda temizlik/bakım durumu) ve gece denetimi (night audit). |
| **POS & Dijital Folio** | `/pos` | Restoran, kafe veya bar satışlarını alma ve harcamayı doğrudan misafirin oda folyosuna işleme (stok ve bakiye eşzamanlı güncellenir). |
| **F&B Maliyet Kontrol** | `/fb-cost` | Mutfak stok sayımı, reçete/maliyet takibi ve eksik ürün veya yüksek fire durumlarında sapma alarmı. |
| **Finans (USALI & Mevzuat)** | `/finance` | USALI standardına uygun gelir-gider takibi ve tüm departmanların net kâra etkisini gösteren kâr köprüsü. |
| **RMS (Gelir Yönetimi)** | `/rms` | Doluluk ve talep durumuna göre dinamik fiyat önerileri sunar; önerinin gerekçesini ("neden?") göstererek onay almanızı sağlar. |
| **Kanal Entegrasyonları** | `/channels` | OTA ve dış satış kanallarının senkronizasyonu ve kanal bazlı performans takibi. |
| **Enerji & Kayıp-Kaçak** | `/energy` | Elektrik, su vb. tüketim verilerini izler; olağandışı gece tüketimlerinde doğrulama görevi üretir. |
| **Güvenlik & Denetim** | `/security` | Yetki kontrolleri, güvenlik olayları ve kritik işlemlerin denetim izi (audit log) kayıtları. |
| **Yönetim (Admin)** | `/admin` | Tesis ayarları, kullanıcılar ve rol tabanlı erişim (RBAC) tanımları. |
| **Platform Yönetimi** | `/platform-admin` | Çoklu tesis / kiracı (tenant) düzeyinde platform yönetimi. |
| **Pilot & Demo** | `/pilot` | 12 aylık demo verisi, tek tuşla veri sıfırlama, pilot başlangıç ölçümleri ve yatırım getirisi (ROI) hesaplayıcısı. |
| **Tanıtım Sayfası** | `/landing` | Platformun değer vaadi, 9 modül özeti ve paket bilgileri (Temel, Pro, Kurumsal). |

---

## 5. Sık Kullanılan İş Akışları

1. **Yeni Rezervasyon ve Check-in:** `/pms` üzerinden rezervasyonu oluşturun → `/front-desk` ekranından misafiri odaya alın (Check-in).
2. **Odaya Harcama İşleme:** `/pos` ekranından siparişi seçin → "Odaya Yaz" ile misafirin dijital folyosuna aktarın.
3. **Fiyat Önerisini Onaylama:** `/rms` sayfasında önerilen fiyatı inceleyin → Gerekçe detayını kontrol edip onaylayın.
4. **Demo Verisini Sıfırlama:** Sunum veya test sonrası `/pilot` ekranından demo verilerini başlangıç durumuna döndürebilirsiniz.

---

## 6. Doğrulama ve Test Komutları (Geliştiriciler İçin)

```bash
npm run typecheck   # TypeScript tip kontrolü
npm run lint        # ESLint kod kalitesi kontrolü
npm test            # Vitest test paketi (21 dosya, 94 test)
npm run build       # Production derlemesi
```
