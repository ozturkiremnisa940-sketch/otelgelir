# FAZ 1: Keşif, kararlar ve proje iskeleti

> **Antigravity komutu:** `faz-01-kesif-ve-proje-iskeleti/README.md dosyasını oku. AGENTS.md kurallarına uy. Varsa docs/STATE.md'ye bak. Önce en fazla 15 maddelik plan çıkar ve onayımı bekle. Onaydan sonra sırayla uygula, testleri çalıştır, biten kutuları [x] yap, commit at ve STATE.md'ye en fazla 20 satır özet ekle. Faz dışına çıkma.`

**Amaç:** Kod başlamadan belirsizlikleri kapatmak ve çalışan boş bir proje kurmak.

### Ürün kararları

- [x] `docs/GLOSSARY.md`: folio, gece denetimi, ADR, RevPAR, TRevPAR, GOP, GOPPAR, pickup, pace, LOS, no-show
- [x] KPI formüllerini sabitle:
  - OCC = satılan oda / satılabilir oda
  - ADR = oda geliri / satılan oda
  - RevPAR = oda geliri / satılabilir oda
  - TRevPAR = toplam gelir / satılabilir oda
  - GOPPAR = GOP / satılabilir oda
- [x] Ücretsiz oda, personel odası ve bakımdaki odanın formüllere etkisini yaz
- [x] Pilot otel senaryosu: 60 oda, 4 kat, 5 oda tipi, 1 restoran, 2 depo
- [x] 6 rol için günlük iş akışı: resepsiyon, housekeeping, mutfak/depo, muhasebe, gelir yöneticisi, genel müdür
- [x] Dış bağımlılık listesi: channel manager, OTA, e-Fatura entegratörü, ödeme, KBS, sayaç, hava verisi. Erişim yoksa **simülatör adaptörü** yazılacak

### Teknik kurulum

- [x] Depo, klasör yapısı, `AGENTS.md`, `docs/STATE.md`, `docs/DECISIONS.md`
- [x] Docker Compose ile PostgreSQL, `.env.example`, secrets repoya girmez
- [ ] Lint, format, tip kontrolü, test ve CI hattı (yapılandırıldı; yerel Node.js kurulumu sonrası çalıştırılacak)
- [x] dev, staging, prod ayrımı ve migration akışı
- [x] `/health` uç noktası ve yapılandırılmış log

**Kabul:** Temiz bir makinede tek komutla açılıyor, CI yeşil, formüller yazılı.

## Bu fazın "bitti" kontrolü

- [ ] Kabul kriteri gösterilebiliyor (Node.js ve Docker kurulumu sonrası doğrulanacak)
- [ ] Tenant izolasyonu ve yetki testleri geçiyor (Faz 2 kapsamı)
- [ ] Kritik işlemler audit log'da (Faz 2 kapsamı)
- [ ] Mobil, tablet ve klavye kontrolü yapıldı (Faz 3 UI kabuğu kapsamı)
- [ ] Boş, hata ve yükleniyor durumları var (Faz 3 UI kabuğu kapsamı)
- [ ] Seed verisi güncellendi (Faz 2/5 kapsamı)
- [x] `docs/STATE.md` yazıldı, commit atıldı
