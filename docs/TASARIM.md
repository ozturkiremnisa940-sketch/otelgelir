# Tasarım Kimliği

| Rol                  | Renk                  | Kullanım                                          |
| -------------------- | --------------------- | ------------------------------------------------- |
| Ana (mavi)           | `#2563EB`             | Birincil buton, bağlantı, aktif menü (beyaz yazı) |
| Enerji (turuncu)     | `#F97316`             | Vurgu, uyarı, grafik (üstüne **koyu** yazı)       |
| Canlı (pembe)        | `#EC4899`             | Gradyan, grafik, rozet                            |
| Koyu turuncu / pembe | `#C2410C` / `#BE185D` | Açık zeminde metin                                |
| Gece zemini          | `#0B1026`             | Koyu tema ve yan menü                             |
| Açık zemin           | `#F7F8FC`             | Sayfa arka planı                                  |

- İmza gradyanı: `linear-gradient(135deg, #2563EB, #EC4899, #F97316)`. Yalnızca başlık şeridi, giriş ekranı ve ana KPI'da kullan.
- Tipografi: başlıkta Plus Jakarta Sans, metinde Inter, sayılarda `tabular-nums`.
- Durum bilgisi yalnızca renkle verilmez; ikon ve metin eşlik eder.

### Her modül sayfasının ortak iskeleti

1. Renkli modül başlığı: ikon, tesis, iş günü, ana eylem
2. 4 KPI kartı (değer, değişim, mini grafik, formül açıklaması)
3. "Bugün ilgilenmen gerekenler" şeridi
4. Ana çalışma alanı (takvim, tablo, pano veya grafik)
5. Sağdan açılan detay paneli (sayfa değiştirmeden işlem)
6. Filtre, kayıtlı görünüm, dışa aktarma

| #   | Modül       | Vurgu           | Sayfanın yıldız bileşeni                     |
| --- | ----------- | --------------- | -------------------------------------------- |
| 1   | PMS         | Mavi            | Sürükle-bırak oda takvimi (tape chart)       |
| 2   | RMS         | Pembe → mavi    | Fiyat ısı takvimi + "neden bu fiyat?" paneli |
| 3   | Kanallar    | Mavi → turuncu  | Kanal sağlık kartları + senkron akışı        |
| 4   | POS & Folio | Turuncu         | Dokunmatik satış ızgarası + canlı adisyon    |
| 5   | F&B Maliyet | Turuncu → pembe | Teorik–fiili sapma şelalesi                  |
| 6   | Finans      | Koyu mavi       | Kâr-zarar ağacı + mutabakat ekranı           |
| 7   | Enerji      | Turuncu → mavi  | Kat/bölge ısı haritası + baz çizgi grafiği   |
| 8   | Dashboard   | Üçlü gradyan    | Ciro → net kâr köprüsü                       |
| 9   | Yönetim     | Pembe           | Rol-izin matrisi + audit zaman çizelgesi     |
