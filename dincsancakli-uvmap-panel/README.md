# Türkiye UV Haritası: Grafana Panel Eklentisi

**Developed by İlkim Dinç & Zeliha Ece Sancaklı**
MIS 233.01 Advanced Web Development · Boğaziçi Üniversitesi · Fall 2026

Türkiye'nin 81 ilinde UV indeksini, Dünya Sağlık Örgütü'nün (DSÖ / WHO) UV renk skalasıyla gösteren bir Grafana **panel eklentisi**. Projenin diğer yarısı olan Open-Meteo **veri kaynağı eklentisini** grup arkadaşı geliştiriyor. Bu panel, o veri kaynağından (ya da aynı formatta veri döndüren herhangi bir kaynaktan) gelen veriyi çizer.

> **Not:** Şu anki örnek dashboard **sahte (örnek) veri** kullanıyor (`provisioning/mock-uv-data.csv`). Gerçek veri, veri kaynağı eklentisi bağlandığında gelecek.

## Özellikler

- 81 ilin sınırlarını ve il merkezlerini gösteren Türkiye haritası
- İller DSÖ UV kategorilerine göre renklendirilir:

  | UV   | Kategori   | Renk    |
  | ---- | ---------- | ------- |
  | 0–2  | Düşük      | yeşil   |
  | 3–5  | Orta       | sarı    |
  | 6–7  | Yüksek     | turuncu |
  | 8–10 | Çok Yüksek | kırmızı |
  | 11+  | Aşırı      | mor     |

- **Zaman kaydırıcısı ve oynat düğmesi:** Gün içinde saatler ilerledikçe renklerin değişimi izlenebilir.
- **Tooltip:** Bir ilin üzerine gelince il adı, plaka, UV değeri ve kategori görünür.
- **Panel ayarları:** görünüm (il alanları / il merkezleri / ikisi), il adlarını göster, renk açıklamasını göster
- **Veri yoksa** panel "Veri yok" yazar. Değer uydurmaz, eksik il gri kalır.
- Geliştirici adları panelde her zaman görünür.

## Kurulum ve çalıştırma

Gerekenler: [Node.js](https://nodejs.org) (24 veya üstü) ve [Docker Desktop](https://www.docker.com/products/docker-desktop/).

```bash
# 1) Bağımlılıkları kur (ilk seferde birkaç dakika sürer)
npm install

# 2) Eklentiyi derle ve değişiklikleri izle (bu pencere açık kalsın)
npm run dev

# 3) YENİ bir terminal penceresinde Grafana'yı başlat
docker compose up --build
```

Sonra tarayıcıda **http://localhost:3000** adresini aç. Giriş gerekmez. **Dashboards → Türkiye UV Haritası** panoyu açar.

Kendi panelini eklemek için: **Dashboards → New → Add visualization**, sonra görselleştirme listesinden **Türkiye UV Haritası**'nı seç.

### Diğer komutlar

```bash
npm run build      # üretim (production) derlemesi -> dist/
npm run test:ci    # birim testleri (Jest)
npm run typecheck  # TypeScript kontrolü
npm run lint       # kod stili kontrolü
npm run e2e        # uçtan uca testler (Grafana çalışırken)
```

## Ortak veri formatı

Panel, her satırda bir ilin bir andaki UV değerini bekler:

| alan         | tür   | örnek                       | açıklama                                                 |
| ------------ | ----- | --------------------------- | -------------------------------------------------------- |
| `time`       | zaman | `2026-07-15T13:00:00+03:00` | ISO metin, epoch ms ya da Grafana zaman alanı            |
| `city`       | metin | `İzmir`                     | il adı (Türkçe karakterli ya da karaktersiz yazılabilir) |
| `plate`      | sayı  | `35`                        | plaka kodu (varsa il eşleştirmesinde bu kullanılır)      |
| `lat`, `lon` | sayı  | `38.4381`, `27.1498`        | il merkezinin koordinatı                                 |
| `uv_index`   | sayı  | `9.1`                       | UV indeksi                                               |

Panel, il başına ayrı zaman serilerini de okur: `time` ve `uv_index` alanları olur, il adı ise serinin `city` etiketinde (label) ya da çerçeve adında yazar. 81 ilin listesi `src/data/cities.json` dosyasında.

## Proje yapısı

```
src/
  module.ts                  Eklentinin giriş noktası ve panel ayarları
  types.ts                   Ayar tipleri ve geliştirici adları
  uv.ts                      DSÖ kategorileri, veri okuma, varsayılan saat seçimi
  uv.test.ts                 Birim testleri
  components/UvMapPanel.tsx  Haritayı çizen React bileşeni
  data/provinces.ts          81 ilin harita çizimleri (otomatik üretildi)
  data/cities.json           81 ilin plaka, ad ve koordinatları
scripts/
  build_geo.py               Natural Earth verisinden harita dosyalarını üretir
  generate_mock_data.mjs     Örnek UV verisini ve örnek dashboard'u üretir
provisioning/                Grafana açılırken yüklenen örnek dashboard ve TestData veri kaynağı
tests/panel.spec.ts          Uçtan uca (E2E) testler
```

## Veri ve lisanslar

- **Harita:** [Natural Earth](https://www.naturalearthdata.com/) 1:10m il sınırları ve yerleşim yerleri (kamu malı / public domain). 11 ilin merkezi Natural Earth'ün yerleşim yeri katmanında yer almadığı için bu illerde ilin etiket noktası kullanıldı (`cities.json` içinde `coordSource: "label_point"`).
- **UV kategorileri ve renkleri:** WHO, _Global Solar UV Index: A Practical Guide_ (2002).
- **Örnek veri:** Güneşin her ildeki yüksekliğinden yaklaşık formülle (UV ≈ 12.5 · cos(zenit)^2.42) hesaplanmış sahte veri. Gerçek ölçüm değildir.
- **Gerçek veri (veri kaynağı eklentisi):** [Open-Meteo](https://open-meteo.com/), CC BY 4.0.

## Bonus olarak değerlendirilmesini istediğimiz özellikler

_(Ödev, bonusların dokümantasyonda belirtilmesini istiyor. Proje ilerledikçe güncellenecek.)_

- Panel işlemleri: DSÖ renklendirmesi, zaman kaydırıcısı ve oynatma, tooltip, 3 panel ayarı
- Testler: Jest birim testleri ve Playwright E2E testleri
- Veri kaynağı eklentisi, AI asistanı, GitHub, YouTube: _eklenecek_
