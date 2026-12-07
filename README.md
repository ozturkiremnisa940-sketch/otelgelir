# Proje Makalesi

## 1. Problem Tanımı
Otel işletmelerinde rezervasyon, oda envanteri, ön büro ve folio, F&B stok ve reçete, enerji tüketimi ile finans süreçlerinin birbirinden kopuk yönetilmesi; fiyatlandırmanın sezgisel kalmasına, stok/fire/sayım farklarından ve enerjiden kaynaklanan kayıp-kaçakların geç fark edilmesine, iz bırakmayan veya yetkisiz işlemlere ve yöneticilerin yalnızca ciroyu görüp gerçek operasyonel kârlılığı (GOP/GOPPAR ve net kâr köprüsü) net takip edememesine yol açmaktadır. İlk sürüm tek otel pilotuyla doğrulansa bile veri modelinin ilk günden çok kiracılı (multi-tenant) kurulmaması ölçeklenmeyi zorlaştırmaktadır.

## 2. Çözüm Mimarisi
Sistem; **SaaS sağlayıcısı → işletme grubu → otel/tesis → departman → kullanıcı** hiyerarşisiyle ilk günden çok kiracılı olarak kurgulanır. Bir kullanıcı farklı otellerde farklı rollerle görev alabilir; tüm sorgu ve yazma işlemleri `tenant/property` kapsamıyla sınırlandırılır ve platform yöneticisi ile otel personeli yetkileri kesin olarak ayrılır.

Platform 9 ana modülden oluşur:
1. **PMS:** Rezervasyon, oda envanteri, konaklama, check-in/out ve housekeeping.
2. **RMS:** Talep tahmini, doluluk, ADR, RevPAR, pickup, booking velocity ve onaylı fiyat önerisi.
3. **Kanal / Rezervasyon Entegrasyonları:** OTA, channel manager, web rezervasyon ve senkronizasyon.
4. **POS ve Dijital Folio:** Restoran, minibar, transfer, spa, ekstra hizmetler, tahsilat, gerekçeli/denetimli override ve ters kayıtla iptal/iade.
5. **F&B Cost Control:** Reçete, porsiyon ve gramaj birimleri, alternatif malzeme, reçete versiyonu, satış hareketiyle stok düşümü, iade/ikram/personel yemeği/zayi ayrımı, depolar arası transfer, satın alma siparişi, mal kabul, lot/SKT, sayım, teorik–fiili tüketim sapma alarmı ve otel politikasına göre negatif stok kontrolü.
6. **Finans ve USALI:** Kasa, banka, cari, fatura, tahakkuk, bütçe, masraf merkezi, mutabakat, USALI hesap/rapor eşlemesi ve Türkiye mevzuatı (e-Fatura/e-Arşiv, e-Defter, KDV, stopaj, KVKK ve saklama yükümlülükleri) uyumu.
7. **Enerji ve Kayıp/Kaçak:** Sayaç/alt sayaç, doluluk/hava/işletme saati/mevsimsellik normalizasyonu, doğrulama görevi açan anomali alarmı, gece tarifesi planlaması ve boş kat kapatma önerisi.
8. **Yönetim Dashboard:** OCC, ADR, RevPAR, TRevPAR, GOP/GOPPAR ve hangi gider/vergi/faiz/amortismanların dahil olduğunu açıklayan net kâr mutabakat köprüsü.
9. **Yönetim:** Kullanıcı, rol (RBAC/ABAC), onay akışı, audit log, bildirim, tesis bazlı konfigürasyon ve çoklu tesis yönetimi.

Gelir yönetiminde fiziksel oda, satılabilir oda, bakım/kapalı oda ve overbooking limitleri; tarih bazlı rezervasyon, iptal, no-show, LOS, kanal, segment ve oda tipi verileri; son 3 saat/24 saat pickup, pace, izinli kaynaklardan rakip fiyatı, etkinlik/tatil takvimi ile değişken maliyet, komisyon, vergi, taban/tavan fiyat ve kanal kısıtları kullanılır. Otel bazında ayarlanabilir başlangıç kuralları (örneğin >10 gün ve doluluk >%60'ta +%15; ≤3 gün ve doluluk >%85'te +%40–60 arası tavanı aşmayan öneri; ≤2 gün ve doluluk <%30'da kontrollü indirim veya kahvaltı/minibar paketi; son 3 saatte net pickup ≥5 odada alarm ve +%20 öneri) ilk sürümde yetkili onayı sonrası gönderilir; min/max fiyat, adım/günlük değişim limiti, blackout, manuel kilit, geri alma, idempotency, optimistic locking ve tam denetim izi uygulanır; ayrımcı veya hassas kişisel veriye dayalı fiyatlama yapılmaz ve A/B testi ölçülmeden tam otomasyona geçilmez.

Kullanıcı deneyiminde rol bazlı ana sayfalar (resepsiyon, mutfak, muhasebe, yönetici), mobil/tablet uyumu, az dokunuşlu akışlar, klavye erişilebilirliği, tesis bazlı saat dilimi/para birimi/dil/vergi/yuvarlama kuralları ve WCAG 2.2 AA hedefi gözetilir. Ürün dışı gereksinimlerde güvenlik (threat modeling, tenant izolasyonu, RBAC/ABAC, MFA, şifreleme, secrets yönetimi, audit log), performans (SLO, yük/soak/stres testleri, kuyruk/cache, yatay ölçekleme), güvenilirlik (yedekleme, restore testi, RPO/RTO, olay müdahalesi), gözlemlenebilirlik ve veri yönetişimi standartları yer alır.

## 3. Hedef Kitle
Tek tesisli oteller ve çok tesisli işletme gruplarındaki işletme sahipleri, genel müdürler, gelir ve satış yöneticileri, ön büro ve housekeeping ekipleri, F&B/mutfak/depo personeli ile finans ve muhasebe birimleri.

## 4. Kazanımlar
* Onaylı fiyat önerileri, kanal/envanter yönetimi ve gelir metriklerinin takibiyle gelir artışı,
* Reçete/sayım/fire takibi, enerji anomalisi doğrulama akışları ve denetimli folio/iptal kayıtlarıyla kaçak ve israfın azalması,
* Rol bazlı ekranlar, net kâr mutabakat köprüsü ve eksiksiz denetim izi ile hızlı, şeffaf ve güvenli operasyon yönetimi.
*



