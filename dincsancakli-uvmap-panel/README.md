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
- **Panel ayarları:** görünüm (il alanları / il merkezleri / ikisi), il adlarını göster, renk açıklamasını göster, uyarı kartlarını göster, uyarı eşiği
- **Otomatik yenileme:** Dashboard yenilendiğinde (canlı panoda 15 dakikada bir) harita, elle bir saat seçilmediyse güncel saate geçer. Seçilen saat yenilemeden sonra da korunur; **Şimdi** düğmesi güncel saate döndürür. Üst çubukta verinin son güncellenme saati yazar.
- **Uyarı kartı:** Seçili saatte UV değeri eşiğin üstünde olan illeri en yüksekten başlayarak listeler ve DSÖ'nün o seviye için genel koruma önerisini gösterir. Eşik panel ayarlarından değiştirilebilir (varsayılan 3, çünkü DSÖ'ye göre UV 3'ten itibaren koruma gerekir; yazın 8 yapılabilir). Eşiği aşan iller haritada kalın çerçeveyle işaretlenir. Bu bir genel bilgilendirmedir, tıbbi tavsiye değildir.
- **AI asistanı (panel tarafı):** Panelin altındaki kutuya "Yarın 12-15 arası Antalya'da olacağım" gibi bir plan yazılır. Soru, veri kaynağı eklentisinin asistanına gönderilir (cümleyi çözen, veriyi çeken ve AI'ın yazdığı sayıları veriyle doğrulayan kısım veri kaynağındadır). Panel cevabı bir kartta gösterir: kartta plan özeti ("Antalya · yarın · 12:00–15:00"), cevabın AI ile mi yazıldığı yoksa doğrudan veriden mi üretildiği ve varsayımlar yer alır. Cevap gelince harita plandaki saate gider ve il halkayla işaretlenir. API anahtarı panele hiç gelmez. Asistan yalnızca panelin veri kaynağı "Türkiye UV (Open-Meteo)" olduğunda çalışır; örnek (sahte veri) panosunda bunu açıklayan bir mesaj gösterir.
- **Kabartma (3D) görünüm (varsayılan):** Panel bu görünümle açılır; haritanın sağ üstündeki **2D | 3D** düğmesiyle (ya da panel ayarlarında **Görünüm**) düz haritaya geçilebilir. Düz harita, Open-Meteo'nun il başına verdiği değeri olduğu gibi gösterir; kabartma ise bu değerlerden üretilen tahmini, nokta nokta dağılımı gösterir. Türkiye gerçek arazi verisiyle gölgeli kabartma olarak çizilir; göller, büyük nehirler, il sınırları ve 81 şehir merkezi görünür.
  - **UV il il değil, nokta nokta tahmin edilir:** Her noktanın UV'si en yakın 6 il merkezinin değerinden uzaklığa göre ağırlıklı ortalamayla bulunur (il sınırlarında keskin geçiş olmaz), sonra o noktanın rakımına göre DSÖ kuralıyla düzeltilir: rakım her 1000 m arttığında UV ~%10–12 artar (hesapta %11). Böylece dağlık yerler vadilerden daha yüksek UV gösterir. Bu bir **tahmindir**: Open-Meteo'nun UV modeli ~40 km çözünürlüklüdür, ince ayrıntı rakım düzeltmesinden gelir.
  - **Gezinme:** bir **ile tıklayınca** harita o ile yakınlaşır (diğer iller kararır, üstte ilin UV'si ve merkez rakımı yazar; asistanın cevabındaki il de büyütülür; 2D'de de çalışır). Fare tekerleği ya da **+ / −** düğmeleriyle yakınlaştırma (12 kata kadar), sürükleyerek kaydırma, denize ya da **Tüm Türkiye** düğmesine tıklayarak başa dönme. Yakınlaşınca şehir adları çıkar ve kabartma netleşir: görünen bölge 4 kat çözünürlüklü arazi karolarıyla (~240 m/piksel) yeniden çizilir (`scripts/make_relief_detail.py`).
  - **Bilgi kutusu:** il adı, il UV'si, il merkezinin rakımı ve farenin altındaki **noktanın rakımı ile tahmini UV'si**.
- **Veri yoksa** panel "Veri yok" yazar. Değer uydurmaz, eksik il gri kalır.
- Geliştirici adları panelde her zaman görünür.

- **Canlı veri (WebSocket):** depo kökündeki `uv-live-server` (`docker compose up -d` ile başlar) Open-Meteo'dan 81 ilin anlık UV değerini 5 dakikada bir çekip panele `ws://localhost:8765` üzerinden gönderir. Kullanıcı saat seçmedikçe harita bu canlı değeri gösterir (saat etiketi "Canlı · 12:15"); üst çubukta bağlantı durumu ve mesaj numarası (`WebSocket · #12`) görünür. Kaydırıcıya ya da oynata dokununca tahmine geçilir, **Canlı** düğmesi geri getirir. Sunucu kapalıysa panel tahmini gösterir ve yeniden bağlanmayı dener. Ayarlar: panel seçeneklerinde **Canlı veri** bölümü. Kod: `src/live.ts`.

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

`uv_index` (ya da `uv` / `value`) adlı bir alanı olmayan çerçeveler atlanır. Örneğin veri kaynağının günlük çerçevesi (`uv_daily`: `uv_max`) haritada kullanılmaz.

Panel, il başına ayrı zaman serilerini de okur: `time` ve `uv_index` alanları olur, il adı ise serinin `city` etiketinde (label) ya da çerçeve adında yazar. 81 ilin listesi `src/data/cities.json` dosyasında.

## Proje yapısı

```
src/
  module.ts                  Eklentinin giriş noktası ve panel ayarları
  types.ts                   Ayar tipleri ve geliştirici adları
  uv.ts                      DSÖ kategorileri, veri okuma, varsayılan saat seçimi
  uv.test.ts                 Birim testleri
  components/UvMapPanel.tsx  Haritayı çizen React bileşeni
  components/ReliefMap.tsx   Gezinilebilir kabartma harita (canvas + SVG)
  reliefField.ts             Nokta nokta UV tahmini (IDW + DSÖ rakım düzeltmesi) ve renklendirme
  img/relief/                Kabartma gölgesi, göl/nehir ve yükseklik görüntüleri (otomatik üretildi)
  img/relief/detail/         Yakınlaşınca yüklenen ayrıntılı kabartma ve su karoları (otomatik üretildi)
  reliefDetail.ts            Görünen bölgeyi ayrıntılı karolarla çizen katman
  live.ts                    Canlı veri: WebSocket bağlantısı, yeniden bağlanma, mesaj doğrulama
  focus.ts                   İle tıklayınca yakınlaşma hesabı
  data/relief.ts             81 il merkezinin rakımı (otomatik üretildi)
  components/AssistantBox.tsx  AI asistanının soru kutusu ve cevap kartı
  assistant.ts               Veri kaynağının asistan sözleşmesi (tipler) ve saat hesapları
  data/provinces.ts          81 ilin harita çizimleri (otomatik üretildi)
  data/cities.json           81 ilin plaka, ad ve koordinatları
scripts/
  build_geo.py               Natural Earth verisinden harita dosyalarını üretir
  generate_mock_data.mjs     Örnek UV verisini ve örnek dashboard'u üretir
  build_relief.py            İl merkezi rakımlarından data/relief.ts dosyasını üretir
  fetch_terrain_tiles.js     Arazi yükseklik verisini indirir (tarayıcı konsolunda çalışır)
  make_relief_assets.py      Yükseklik verisinden img/relief/ görüntülerini üretir
  elevations_open_meteo.json 81 il merkezinin rakımı (Open-Meteo Elevation API)
  ne_10m_lakes_turkey.geojson, ne_10m_rivers_turkey.geojson  Göl ve nehirler (Natural Earth)
provisioning/                Grafana açılırken yüklenen örnek dashboard ve TestData veri kaynağı
tests/panel.spec.ts          Uçtan uca (E2E) testler
```

## Veri ve lisanslar

- **Harita:** [Natural Earth](https://www.naturalearthdata.com/) 1:10m il sınırları ve yerleşim yerleri (kamu malı / public domain). 11 ilin merkezi Natural Earth'ün yerleşim yeri katmanında yer almadığı için bu illerde ilin etiket noktası kullanıldı (`cities.json` içinde `coordSource: "label_point"`).
- **UV kategorileri ve renkleri:** WHO, _Global Solar UV Index: A Practical Guide_ (2002).
- **Örnek veri:** Güneşin her ildeki yüksekliğinden yaklaşık formülle (UV ≈ 12.5 · cos(zenit)^2.42) hesaplanmış sahte veri. Gerçek ölçüm değildir.
- **Gerçek veri (veri kaynağı eklentisi):** [Open-Meteo](https://open-meteo.com/), CC BY 4.0.
- **Arazi (kabartma görünüm):** AWS Open Data [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (Mapzen); Türkiye için ağırlıklı olarak NASA SRTM ve EU-DEM (Copernicus programı, Avrupa Birliği). Genel görünüm yaklaşık 1 km, yakınlaşınca yüklenen karolar yaklaşık 240 m çözünürlükte gölgelendirilmiştir.
- **Göl ve nehirler:** [Natural Earth](https://www.naturalearthdata.com/) (kamu malı).
- **İl merkezi rakımları:** Open-Meteo Elevation API, Copernicus DEM GLO-90 (© DLR e.V. 2010-2014 ve © Airbus Defence and Space GmbH 2014-2018, Avrupa Birliği ve ESA'nın COPERNICUS programı kapsamında).
- **Rakım etkisi:** WHO, UV radyasyonu: rakım her 1000 m arttığında UV ~%10–12 artar.

## Bonus olarak değerlendirilmesini istediğimiz özellikler

Tam liste ve her bonusun hangi dosyada kontrol edileceği, depo kökündeki [README](../README.md#bonus-olarak-değerlendirilmesini-istediğimiz-özellikler) tablosundadır. Bu panelle ilgili olanlar:

- **Panel işlemleri:** DSÖ renklendirmesi, zaman kaydırıcısı ve oynatma, tooltip, ayarlanabilir eşikli uyarı kartları ve DSÖ önerileri, otomatik yenileme, panel ayarları; kabartma (3D) görünüm (gerçek arazi, rakıma göre nokta nokta tahmini UV, yakınlaşınca ayrıntılı arazi karoları); ile tıklayınca yakınlaşma
- **WebSocket:** `src/live.ts` ve `../uv-live-server/`: canlı UV verisi sunucudan WebSocket ile akar
- **AI asistanı arayüzü:** soru kutusu, örnek sorular, cevap kartı, haritada plandaki il ve saate gitme (`src/components/AssistantBox.tsx`)
- **Testler:** 66 Jest birim testi (`src/**/*.test.ts(x)`) ve 6 Playwright E2E testi (`tests/panel.spec.ts`, GitHub Actions'ta her push'ta gerçek Grafana'da çalışır)
