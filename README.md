# Türkiye UV Asistanı: Grafana Eklentileri

[![CI](https://github.com/ursulshka/turkiye-uv-grafana/actions/workflows/ci.yml/badge.svg)](https://github.com/ursulshka/turkiye-uv-grafana/actions/workflows/ci.yml)
[![E2E](https://github.com/ursulshka/turkiye-uv-grafana/actions/workflows/e2e.yml/badge.svg)](https://github.com/ursulshka/turkiye-uv-grafana/actions/workflows/e2e.yml)

**Developed by İlkim Dinç & Zeliha Ece Sancaklı** (grup: 2 kişi)
MIS 233.01 Advanced Web Development · Boğaziçi Üniversitesi · Fall 2026

Türkiye'nin 81 ilinde UV indeksini canlı Open-Meteo tahmin verisiyle, DSÖ (WHO) renk skalasıyla bir harita üzerinde gösteren ve "Yarın 12-15 arası Antalya'da olacağım" gibi bir plan cümlesini **veriye dayanarak** cevaplayan, Grafana için üç eklentiden (iki panel, bir veri kaynağı) ve küçük bir canlı veri sunucusundan oluşan bir proje.

🎬 **Demo videosu:** https://youtu.be/bdwFSWJMRLo

Videoda her bölüm ekrandaki Türkçe açıklamalarla anlatılır. Arka plandaki müzik **bizim ürettiğimiz özgün bir techno parçasıdır: La minör, 128 BPM**, akor dizisi Am · F · C · G. Hazır ses örneği kullanılmadı; bütün sesler Python ile sıfırdan sentezlendi. Betik ve ayrıntılar: [`demo-video/`](demo-video).


| Klasör | Eklenti | Geliştiren |
| --- | --- | --- |
| [`dincsancakli-uvmap-panel`](dincsancakli-uvmap-panel) | **Panel:** 81 il haritası, DSÖ renkleri, zaman kaydırıcısı, tooltip, gezinilebilir kabartma (3D) harita, rakıma göre nokta nokta UV tahmini, uyarı eşiği ve uyarı kartları, otomatik yenileme, AI asistanı arayüzü | İlkim Dinç |
| [`dincsancakli-uvtrend-panel`](dincsancakli-uvtrend-panel) | **İkinci panel:** seçilen ilin saatlik UV eğrisi, DSÖ renk bantları, günlük tepe saati, "şimdi" çizgisi, açık gökyüzü çizgisi; pano değişkeniyle (il listesi) çalışır | Zeliha Ece Sancaklı (iki ismimiz panelde yazar) |
| [`dincsancakli-openmeteo-datasource`](dincsancakli-openmeteo-datasource) | **Veri kaynağı:** Open-Meteo'dan saatlik ve günlük UV tahmini, önbellek, hata yönetimi, pano değişkeni (`$city`) desteği, API anahtarı gizli tutulan AI asistanı | Zeliha Ece Sancaklı |
| [`uv-live-server`](uv-live-server) | **Canlı veri sunucusu (WebSocket):** Open-Meteo'dan 81 ilin anlık UV değerini 5 dakikada bir çekip harita paneline WebSocket ile gönderir | İlkim Dinç |

![Türkiye UV Haritası, kabartma (3D) görünüm](dincsancakli-uvmap-panel/src/img/screenshot.png)

_Kabartma (3D) görünüm, canlı Open-Meteo verisi, 14 Aralık 2026 12:00. Renkler il verisinden ve DSÖ rakım kuralından tahmin edilir: yüksek kesimlerde UV daha yüksektir (sarı)._

## Zorunlu şartlar

- [x] Eklentiler **derleniyor** (`npm run build` üçünde de `compiled successfully`)
- [x] Eklentiler Grafana'da **yükleniyor** (Grafana 13.2.4, Docker)
- [x] İki ismimiz de panelin altında görünür: "Developed by İlkim Dinç & Zeliha Ece Sancaklı · MIS 233 · Fall 2026" (veri kaynağının ayar ekranında da yazar)

## Kurulum ve çalıştırma

Gerekenler: Node.js 24+ ve Docker Desktop. Repo kökünde:

```bash
# 1) Panel
cd dincsancakli-uvmap-panel && npm install && npm run build && cd ..

# 2) Saatlik eğri paneli
cd dincsancakli-uvtrend-panel && npm install && npm run build && cd ..

# 3) Veri kaynağı
cd dincsancakli-openmeteo-datasource && npm install && npm run build && cd ..

# 4) (İsteğe bağlı) yapay zekâ anahtarı: .env.example dosyasını .env olarak kopyala ve doldur.
#    .env dosyası git'e GİTMEZ. Boş bırakılırsa asistan, veriden üretilen şablon cevabı verir.
cp .env.example .env

# 5) Grafana'yı üç eklentiyle ve canlı veri sunucusuyla (WebSocket, port 8765) başlat
docker compose up -d
```

`docker compose up -d` iki servis başlatır: **grafana** (port 3000) ve **uv-live** (WebSocket sunucusu, port 8765). Sunucunun çalıştığını `docker compose logs -f uv-live` ile görebilirsin; her veri çekişinde `#1 2026-12-20T12:15 · 81 il · en yüksek …` gibi bir satır yazar.

Sonra http://localhost:3000 adresini aç. Giriş gerekmez. İkinci pano **Türkiye UV: il seçerek saatlik eğri** (üstteki "İl" listesinden il seçilir; haritanın sağ üstündeki bağlantıdan da açılır). Ana sayfa **Türkiye UV Haritası (canlı Open-Meteo verisi)** panosudur ve 15 dakikada bir yenilenir. Kapatmak için `docker compose down`.

**Yapay zekâ ayarı (`.env`):** Herhangi bir OpenAI uyumlu sohbet API'si çalışır (biz OpenRouter ile denedik):

```
UV_AI_BASE_URL=https://openrouter.ai/api/v1
UV_AI_MODEL=<sağlayıcının bir sohbet (instruct) modeli>
UV_AI_API_KEY=<kendi anahtarın>
```

Değerleri değiştirdikten sonra `docker compose up` ile Grafana'yı yeniden başlat. Anahtar boşsa uygulama bozulmaz, asistan şablon cevap verir.

Testler: her eklenti klasöründe `npm run test:ci`, `npm run typecheck`, `npm run lint`. Panelin kendi örnek (sahte veri) panosu ve veri formatı için [`dincsancakli-uvmap-panel/README.md`](dincsancakli-uvmap-panel/README.md), veri kaynağı ayrıntıları için [`dincsancakli-openmeteo-datasource/README.md`](dincsancakli-openmeteo-datasource/README.md).

## Canlı veri: WebSocket sunucusu (`uv-live-server`)

Harita paneli, sorgudan gelen saatlik tahminin yanında **sunucudan WebSocket ile akan anlık UV değerlerini** de gösterir.

```
 Open-Meteo ──(5 dk'da bir, 81 il tek istek)──► uv-live-server ──WebSocket (ws://localhost:8765)──► harita paneli
 (current=uv_index, 15 dk'lık anlık değer)        Node.js + ws                                    "Canlı · 12:15"
```

**Başlatma** (ikisinden biri):

```bash
# a) Docker ile (önerilen): Grafana ile birlikte başlar
docker compose up -d                  # logları: docker compose logs -f uv-live

# b) Elle (Node.js 20+)
cd uv-live-server && npm install && npm start
```

Ayarlar (ortam değişkeni): `PORT` (varsayılan 8765), `POLL_SECONDS` (varsayılan 300, en az 60). Docker'da `.env` dosyasına `UV_LIVE_POLL_SECONDS=60` yazılarak sıklık değiştirilebilir.

**Nasıl çalışır:**
- Sunucu açılınca ve sonra her 5 dakikada bir Open-Meteo'ya 81 il merkezi için **tek istek** atar (`current=uv_index`). Bu Open-Meteo'nun 15 dakikalık anlık değeridir.
- Sonucu bağlı tüm panellere JSON olarak gönderir: `{"type":"uv","seq":12,"time":"2026-12-20T12:15","fetchedAt":"…","values":[{"plate":7,"name":"Antalya","uv":3.1,"isDay":true}, …]}`. Yeni bağlanan panel son veriyi hemen alır.
- Open-Meteo'ya ulaşılamazsa `{"type":"error",…}` gönderir ve 60 saniye sonra yeniden dener. **Değer uydurulmaz, sabit ya da taklit veri yoktur.**
- Kopan bağlantılar 30 saniyede bir ping ile temizlenir.

**Panelde:**
- Üst çubukta bağlantı durumu görünür: yeşil nokta ile `WebSocket · #12`. Buradaki sayı, sunucunun mesaj numarasıdır; fareyle üzerine gelince alınan mesaj sayısı, son mesaj saati ve Open-Meteo değer zamanı görünür.
- Kullanıcı saat seçmedikçe harita **canlı değeri** gösterir; saat etiketi `Canlı · 12:15` olur.
- Kaydırıcıya, oynat düğmesine dokununca ya da asistan bir saat seçince harita tahmine geçer. **Canlı** düğmesi geri getirir.
- Sunucu kapalıysa panel bozulmaz: `WebSocket · bağlı değil` yazar, tahmini göstermeye devam eder ve 2, 4, 8 … en fazla 30 saniye arayla yeniden bağlanmayı dener.
- Panel ayarlarında **Canlı veri** bölümünden açılıp kapatılabilir, sunucu adresi değiştirilebilir.

**Kod:**
- Sunucu: `uv-live-server/server.mjs`, saf fonksiyonlar `lib.mjs`.
- Panel: `dincsancakli-uvmap-panel/src/live.ts` (bağlantı, yeniden bağlanma, mesaj doğrulama), `UvMapPanel.tsx`.
- Testler:
  - `uv-live-server/test.mjs`: 6 test; biri sunucuyu gerçekten başlatıp WebSocket istemcisiyle 81 ilin verisini alır. Bu testte internet gerekmesin diye Open-Meteo yerine yerel bir test sunucusu kullanılır.
  - `src/live.test.ts`.

## Nasıl çalışıyor?

```
 Open-Meteo API ──► Veri kaynağı eklentisi ──► Panel eklentisi (harita, kartlar)
 (81 il, tek istek)   · önbellek, hata yönetimi    ▲
                      · saatlik/günlük tablo        │ "Yarın 12-15 arası Antalya'da olacağım"
                      · pano değişkeni ($city)      │
                      · askAssistant()  ◄───────────┘ (soru kutusu)
                             │
                             ▼  Grafana veri proxy'si (API anahtarı burada eklenir)
                         LLM (OpenAI uyumlu)
```

1. **Veri:** Veri kaynağı, 81 ilin merkez koordinatları için Open-Meteo'ya **tek istek** atar (`Europe/Istanbul` saat dilimi) ve cevabı tablo biçimine çevirir (`uv_hourly`: time, city, plate, lat, lon, uv_index, uv_clear_sky; `uv_daily`: günlük en yüksek UV). Panel bu tabloyu okuyup haritayı boyar.
2. **Panel:** İller DSÖ kategorisine göre renklenir (UV en yakın tam sayıya yuvarlanır: 0-2 Düşük, 3-5 Orta, 6-7 Yüksek, 8-10 Çok yüksek, 11+ Aşırı). Veri olmayan il gri kalır, değer uydurulmaz.
3. **Asistan:** Soru kutusuna yazılan cümle veri kaynağındaki `askAssistant` fonksiyonuna gider (ayrıntı aşağıda).

## Bonus olarak değerlendirilmesini istediğimiz özellikler

Ödevin "Bonus Point Guide" tablosuna göre, **gerçekten yaptıklarımız** ve kanıtları:

Her satırın son sütunu, hocanın kontrol edeceği dosya ya da klasördür.

| Kategori | İddiamız | Nerede kontrol edilir |
| --- | --- | --- |
| **Datasource usage** | Var olan bir Grafana veri kaynağını da kullanıyoruz: harita panelinin örnek panosu, Grafana'nın hazır **TestData** veri kaynağından (CSV sorgusu) 81 ilin saatlik UV verisini okur. Panel, TestData'dan da kendi veri kaynağımızdan da gelen aynı tablo biçimini çizer. E2E testleri de bu panoyla çalışır | `dincsancakli-uvmap-panel/provisioning/datasources/datasources.yml`, `provisioning/dashboards/dashboard.json`, `provisioning/mock-uv-data.csv` |
| **Datasource add** | Yeni bir veri kaynağı eklentisi yazdık (`dincsancakli-openmeteo-datasource`) | `dincsancakli-openmeteo-datasource/` |
| **Datasource ops** | REST API'den veri okuma (Open-Meteo); sorgu düzenleyicide parametreler (mod: saatlik/günlük/ikisi, gün sayısı 1-7, il listesi); **pano değişkeni desteği**: `metricFindQuery` 81 ili açılır listeye verir, sorguda `$city` (tek ya da çoklu seçim) kullanılır; API verisini tablo (data frame) biçimine çevirme; hata yönetimi (ağ hatası, limit/429, geçersiz yanıt: anlaşılır mesaj, eksik değer uydurulmaz); 15 dk önbellek (aynı anda gelen istekler tek isteğe indirilir, hatalar önbelleğe yazılmaz) | `src/openmeteo.ts`, `src/transform.ts`, `src/datasource.ts` (`metricFindQuery`, `applyTemplateVariables`), `src/variables.tsx` (Grafana 13 değişken desteği), `src/components/QueryEditor.tsx`, pano: `provisioning/dashboards-json/uv-il-egrisi.json` |
| **Panel ops** | Grafana sorgusundan gelen gerçek veriyi çizme; DSÖ renklendirmesi; gezinilebilir kabartma (3D) harita (varsayılan görünüm), ile tıklayınca o ile yakınlaşma, yakınlaşınca yüklenen ayrıntılı arazi karoları ve rakıma göre nokta nokta UV tahmini; zaman kaydırıcısı ve oynat düğmesi; il üzerine gelince tooltip; 6 panel ayarı (görünüm, il adları, lejant, uyarı kartları, uyarı eşiği, AI asistanı); ayarlanabilir eşikli uyarı kartları ve DSÖ önerisi; otomatik yenilemede güncel saate geçme ve "Şimdi" düğmesi; panel boyutuna göre ölçeklenen harita (responsive) | `dincsancakli-uvmap-panel/src/` |
| **WebSocket** | Canlı veri Open-Meteo'dan kendi yazdığımız sunucuya, oradan WebSocket ile harita paneline akar (taklit ya da sabit veri yok). Panel bağlantı durumunu ve mesaj numarasını gösterir, koparsa yeniden bağlanır. Başlatma: `docker compose up -d` (ayrıntı yukarıda "Canlı veri" bölümünde) | `uv-live-server/` (`server.mjs`, `lib.mjs`, `test.mjs`), `dincsancakli-uvmap-panel/src/live.ts`, `src/components/UvMapPanel.tsx`, `docker-compose.yml` (`uv-live` servisi) |
| **Additional panel** (1 ek panel) | Ek bir panel eklentisi yazdık: `dincsancakli-uvtrend-panel` (seçili ilin saatlik UV eğrisi: DSÖ renk bantları, günlük tepe noktası ve saati, "şimdi" çizgisi, açık gökyüzü çizgisi, fareyle saat/değer/kategori, 5 panel ayarı, veri yoksa açıklayıcı mesaj). Aynı veri kaynağını kullanır, harita panelinin tamamlayıcısıdır | `dincsancakli-uvtrend-panel/`, pano "il seçerek saatlik eğri" |
| **UI/UX quality** | Türkçe arayüz; DSÖ'nün resmî UV renkleri ve lejant; varsayılan açılan kabartma (3D) harita, tek tıkla 2D/3D geçişi; ile tıklayınca yumuşak yakınlaşma ve il kartı (UV, kategori, merkez rakımı); fareyle il ve nokta bilgisi (rakım, tahmini UV); yakınlaşınca netleşen arazi; üst çubukta canlı bağlantı durumu ve tek tıkla "Canlı"/"Şimdi"e dönüş; asistan için tıklanabilir örnek sorular ve cevaptaki ile otomatik yakınlaşma; veri yokken, yüklenirken ya da hata olduğunda anlaşılır mesaj; panel boyutuna uyum (küçük panelde harita kaybolmaz, içerik kaydırılır); açık ve koyu temaya uyum (Grafana tema renkleri) | `dincsancakli-uvmap-panel/src/components/` (`UvMapPanel.tsx`, `ReliefMap.tsx`, `AssistantBox.tsx`), `dincsancakli-uvtrend-panel/src/components/UvTrendPanel.tsx` |
| **Pano JSON'u** (isteğe bağlı) | Eklentileri kullanan hazır panolar repoda: ana pano (harita + uyarı kartları + asistan, canlı Open-Meteo verisi), il seçerek saatlik eğri panosu (`$city` değişkenli) ve harita panelinin sahte veriyle çalışan örnek panosu. Grafana açılırken otomatik yüklenir (provisioning); istenirse Grafana'da *Dashboards → New → Import* ile de içe aktarılabilir | `provisioning/dashboards-json/uv-live.json`, `provisioning/dashboards-json/uv-il-egrisi.json`, `dincsancakli-uvmap-panel/provisioning/dashboards/dashboard.json` |
| **AI** | Aşağıdaki bölüm | `src/assistant/` (veri kaynağı), `AssistantBox.tsx` (panel) |
| **GitHub** | Herkese açık repo | bu repo |
| **Documentation** | Kurulum ve çalıştırma adımları, mimari, WebSocket sunucusu, sınırlamalar, demo videosu bağlantısı ve bu bonus tablosu (bu dosya ve eklenti README'leri) | `README.md`, `*/README.md`, `*/CHANGELOG.md` |
| **Test** | Jest birim testleri: veri kaynağı 115, harita paneli 66 (UV okuma, kabartma, ile yakınlaşma, WebSocket canlı veri, hata durumları, asistan), saatlik eğri paneli 16; WebSocket sunucusu 6 test (`node --test`, uçtan uca dahil); harita paneli için 6 Playwright E2E testi (gerçek Grafana'da: isimler, harita, 3D/2D, ile tıklama, WebSocket canlı veri); `typecheck` ve `lint` uyarısız. **GitHub Actions** her push'ta hepsini çalıştırır: `CI` (3 eklenti: kurulum, typecheck, lint, test, derleme + sunucu testleri) ve `E2E` (Docker'da Grafana + Playwright + canlı WebSocket sunucusu); rozetler bu dosyanın başında. Yerelde: her eklenti klasöründe `npm run test:ci`, sunucuda `npm test`, E2E için `dincsancakli-uvmap-panel` klasöründe `docker compose up -d` ve `npm run e2e` | `.github/workflows/`, `*/src/**/*.test.ts(x)`, `dincsancakli-openmeteo-datasource/src/**/__tests__/`, `uv-live-server/test.mjs`, `dincsancakli-uvmap-panel/tests/panel.spec.ts`, [Actions sayfası](https://github.com/ursulshka/turkiye-uv-grafana/actions) |
| **Good code** | TypeScript, ayrı modüller (parse / veri / doğrulama), ortak sözleşmeli tipler, testli saf fonksiyonlar | `*/src/` |
| **YouTube** | Demo videosu: https://youtu.be/bdwFSWJMRLo. Ekranda her bölümü anlatan Türkçe açıklamalar var; arka planda kendi ürettiğimiz özgün techno parçası (La minör, 128 BPM, kodla sentezlendi, telif sorunu yok) | bu dosyanın başı, `demo-video/` (`make_techno.py`, `yazilar.ass`) |

Hak iddia **etmediğimiz:** Superset (bu projede Superset eklentisi yazmadık).

## AI bölümü: "Uydurmayan UV asistanı"

**Fikir.** Büyük dil modelleri akıcı ama güvenilmez yazar: sayıyı, saati yanlış söyleyebilir. UV gibi sağlıkla ilgili bir konuda bu kabul edilemez. Bu yüzden LLM'e **bilgiyi bulma** işini vermiyoruz, yalnızca **veriden çıkarılmış bir cevabı akıcı Türkçeyle yazma** işini veriyoruz ve yazdığını **kontrol ediyoruz**.

**Yöntem (veri kaynağında, `askAssistant`):**
1. **Planı çöz (LLM'siz):** Kural tabanlı çözümleyici cümleden il (Türkçe ekleriyle: "İzmir'deyim", "Antalya'da") ya da bilinen bir yer, gün (bugün / yarın / öbür gün) ve saat ya da günün bölümünü çıkarır. Anlayamazsa ya da desteklenmeyen bir zaman ifadesi varsa ("haftaya", "cuma") tahmin yürütmek yerine bunu söyler. Varsayımlar (ör. gün belirtilmedi, bugün alındı) cevap kartında görünür. **Yerler:** il adının yanında 90 bilinen yeri de tanır: semtler (Taksim, Kadıköy, Kızılay…), sahiller (Ölüdeniz, Kaş, Bodrum…), kayak merkezleri (Uludağ, Palandöken, Erciyes…), yaylalar, dağlar ve turistik yerler (Kapadokya, Pamukkale, Efes…). Her yer bir ile bağlıdır (`src/shared/places.ts`); cevapta yerin hangi ilde olduğu yazar. Kayak merkezi, yayla ve dağlarda rakım farkına göre DSÖ notu (her 1000 m'de ~%10–12), kayak merkezlerinde kar, sahillerde kum ve deniz yansıması eklenir. Bu not **kodla** yazılır, LLM'e verilmez ve doğrulamadan sonra eklenir. Günlük kelimeyle karışan adlar ("kemer", "bebek", "kaş") yalnızca büyük harfle yazılınca yer sayılır.
2. **Gerçekleri hazırla:** Open-Meteo verisinden o il ve saat aralığı için UV değerleri, DSÖ kategorisi, en yüksek saat ve koruma gerektiren saatler hesaplanır. Veri yoksa **"veri yok"** der.
3. **Şablon cevap üret:** Gerçeklerden deterministik bir metin yazılır. Bu her zaman doğrudur.
4. **LLM yalnızca ifade eder:** Anahtar tanımlıysa LLM, gerçekleri verilen metni daha doğal yazar.
5. **Doğrula:** LLM metnindeki her sayı ve saat gerçeklerle karşılaştırılır; ayrıca cümlenin **iddiası** da denetlenir: "en yüksek" saat gerçekten tepe saati mi, UV aralığı tam olarak en küçük/en büyük değer mi, kategori doğru mu, başka il ya da gün geçiyor mu, SPF/yanma süresi gibi kişisel bir sayı var mı. Uyuşmayan bir şey varsa LLM metni **atılır**, şablon cevap gösterilir ve kartta neyin uyuşmadığı yazar. LLM çağrısı hata verir ya da boş dönerse yine şablon cevap gösterilir.
6. **Her cevapta** "genel bilgilendirmedir, tıbbi tavsiye değildir" ve "UV değerleri ölçüm değil, hava tahmin modeli çıktısıdır" notu bulunur. Cilt tipi, yanma süresi gibi kişisel/tıbbi bir hesap yapılmaz.

**Gizli API anahtarı.** Anahtar panelde ve tarayıcıda yoktur. Veri kaynağının `secureJsonData` alanında durur ve Grafana'nın veri proxy'si, isteği sağlayıcıya iletirken `Authorization` başlığını sunucu tarafında ekler (`plugin.json` içindeki `routes`). Panel, anahtarı hiç görmeden `askAssistant` fonksiyonunu çağırır.

**Panel tarafı.** Soru kutusu, örnek sorular, cevap kartı (plan özeti, "AI ile yazıldı" / "veriden hazırlandı" rozeti, varsayımlar, doğrulama uyarısı) ve cevap gelince haritanın plandaki saate gidip ili halkayla işaretlemesi.

### Doğruluk deneyi: yapay zekâ UV konusunda uydurma yapıyor mu?

**Soru.** Bir dil modeli (LLM) UV değerleri hakkında soru yanıtlarken uydurma yapıyor mu? Bizim tasarımımız (soruyu önce kodla çözmek, verileri kodla hesaplamak, LLM'e yalnızca ifade ettirmek, çıkan metni doğrulamak) bunu ne kadar azaltıyor?

**Yöntem.** `dincsancakli-openmeteo-datasource/experiment/` klasöründe, tekrar çalıştırılabilir bir deney:

- 30 soru ve beklenen sonuçları çalıştırmadan önce elle yazıldı (net plan, günün bölümü, yazım farkları, eksik/geçersiz bilgi, kapsam dışı/kişisel soru, uç durum).
- Veri dondurulur: gerçek Open-Meteo tahmini bir kez indirilir (`snapshot.json`); yüksek UV'yi sınamak için ayrıca **sentetik** bir yaz günü kullanılır (gerçek veri değildir, raporda böyle etiketlenir).
- Doğru cevap, doğrulayıcıdan **bağımsız yazılmış bir denetçi** ile ham veriden hesaplanır (aralık min/max mi, tepe saati doğru mu, kategori, il, gün, SPF/yanma süresi gibi kişisel bilgi).
- Koşullar: **C0** sade LLM (veri yok) · **C1** LLM + doğrulanmış veriler, doğrulama yok · **C2** C1 + doğrulayıcı + şablon yedeği (sistemimiz).
- Model: `meta/muse-ember-1.1:free`, `temperature: 0`. Her soru 2 kez soruldu (aynı metin çıktığı için bağımsız örnek sayılmaz: 28 benzersiz metin).
- Not: Bu modelin ücretsiz (`:free`) sürümü deneyden sonra OpenRouter'dan kaldırıldı. Demo, aynı modelin ücretli sürümüyle (`UV_AI_MODEL=meta/muse-ember-1.1`) çalışır.

**Sonuçlar** (ayrıntı: `experiment/out/RESULTS.md`, `experiment/out/REANALYSIS.md`):

| | Sonuç |
|---|---|
| Soru çözümleyici (kodla, LLM yok) | ilk koşuda 27/30; hata bulundu ve düzeltildi → 30/30 (**düzeltme aynı sorular üzerinde yapıldığı için 30/30 bağımsız bir doğruluk ölçüsü değildir**) |
| Veri verilmeyen LLM (C0), geçerli sorular | 37/46 yanıtta (%80) veriyle çelişen ya da veriye dayanmayan iddia; C0 yanıtlarının (60) %93'ü kesin UV/saat/kategori iddiası içeriyor |
| Veri verilmeyen LLM, cevaplanmaması gereken sorular (Mars, Paris, "haftaya", geçersiz saat) | 12/14 (%86) uydurdu; "cilt tipin 2, ~20 dakikada yanarsın" ve "SPF 50+" gibi kişisel tavsiyeler de verdi |
| Doğrulanmış veriyle LLM (C1) | 28 benzersiz metnin hiçbirinde hata bulunmadı (denetçiye göre); yanlış alarm 0 |
| Sistemimiz (C2) | kullanıcıya ulaşan hatalı yanıt 0/46 |

**Doğrulayıcıyı sınamak için hata enjeksiyonu.** Doğal hata neredeyse çıkmadığı için doğrulayıcıyı, hatasız gerçek LLM metinlerine bilerek hata sokarak sınadık (bunlar gerçek LLM hataları değil, bizim ürettiğimiz hatalardır):

| Doğrulayıcı | Bilinen kalıplardaki 187 enjekte hatadan yakalanan |
|---|---|
| v1: yalnız sayı kontrolü (ilk sürüm) | 79/187 (%42): yanlış kategori, il, gün, tepe saati ve UV aralığını **hiç** yakalamadı |
| v2: iddia kontrolü (şimdiki sürüm) | 187/187 (%100) |
| v2, bilinen kör noktalar ("UV zirvesi 14:00", "saat 14'te", yazıyla sayı, kategori sözcüksüz ciddiyet çelişkisi) | 0/104 |

Yani deney bize iki şey gösterdi: (1) ilk doğrulayıcımız sayıları denetliyor ama cümlenin **ne iddia ettiğini** denetlemiyordu; bunu deneyle bulup düzelttik. (2) Doğrulayıcı desen tabanlıdır ve bilmediği ifade kalıplarını yakalayamaz; asıl güvenlik, LLM'e hesaplama yaptırmamak ve LLM metni şüpheliyse şablonu göstermektir.

**Sınırlar.** Tek bir ücretsiz model, küçük örneklem; yüzdeler kaba göstergedir. Soruları biz yazdık. Denetçi ve doğrulayıcı aynı kişilerce yazıldığı için ortak kör noktaları olabilir. İlk koşuda denetçinin kendisinde de bir hata bulundu (11 sahte alarm) ve düzeltildi; tüm ham LLM metinleri `results.json` içinde saklıdır. İlk koşuda `max_tokens: 1500` iken düşünen modelin yanıtlarının 15/24'ü boş döndü (şablon yedeği devreye girdi); `4000`'e çıkarınca 0/46.


## Teslim paketi (Moodle)

Grup: **İlkim Dinç ve Zeliha Ece Sancaklı** (her iki öğrenci de aynı dosyaları kendi hesabından yükler).

| İstenen | Nerede |
| --- | --- |
| Git repo bağlantısı | https://github.com/ursulshka/turkiye-uv-grafana |
| Eklenti klasörleri (kaynak kod, `plugin.json`, derleme betikleri) | `dincsancakli-uvmap-panel/`, `dincsancakli-uvtrend-panel/`, `dincsancakli-openmeteo-datasource/` (ayrıca `uv-live-server/`) |
| Grafana'da çalışan eklentinin ekran görüntüsü, isimlerle | Her iki panelin altında "Developed by İlkim Dinç & Zeliha Ece Sancaklı" yazar; görüntü Moodle'a yüklenen dosyalardadır |
| Demo videosu | Bu dosyanın başındaki YouTube bağlantısı (nasıl hazırlandığı ve müziği: `demo-video/`) |
| README (kurulum ve çalıştırma) | bu dosya, "Kurulum ve çalıştırma" bölümü |
| İsteğe bağlı pano JSON'u | `provisioning/dashboards-json/` |

## Çalışma yöntemimiz

Özellik eklemekle yetinmedik; her parçayı **çalıştırıp ölçerek** ilerledik ve bulduğumuz hataları kayda geçirdik:

- **Deney ve ölçüm.** Yapay zekâ asistanını "çalışıyor gibi" görünce bırakmadık; 30 soruluk, ham veriden bağımsız hesaplanan doğru cevaplı bir deney yazdık. İlk soru çözümleyici 30 sorunun 27'sini doğru anladı (üçü: "haftaya", "Kars'tayım" gibi ifadeler); hataları düzelttik. İlk doğrulayıcı hatalı cevapların yalnızca %42'sini yakaladı (79/187); bunu ölçerek öğrenip doğrulayıcıyı yeniden yazdık (187/187). Denetçinin kendisinde de 11 sahte alarm bulup düzelttik. İlk koşuda düşünen modelin cevaplarının 15/24'ünün boş döndüğünü deneyle gördük ve token sınırını artırdık (0/46). Sınırlarımızı da yazdık (aşağıdaki "Sınırlamalar").
- **Gerçek ortamda sınama.** Birim testleri geçse de Grafana 13'te il listesinin boş kaldığını canlı panoda gördük: sürüm, düz `metricFindQuery`'yi tanımıyordu ve veri kaynağının kendi değişken desteğini (`CustomVariableSupport`) istiyordu; düzelttik. Küçük panelde haritanın kaybolması ve kurulum adımlarındaki eksikler de gerçek Grafana'da ve temiz kurulumda ortaya çıktı, düzeltildi.
- **Otomatik güvence.** Birim testleri, E2E testleri (gerçek Grafana'da Playwright) ve GitHub Actions her push'ta çalışır; `typecheck` ve `lint` uyarısızdır.
- **Güvenlik alışkanlıkları.** API anahtarı yalnızca yerel `.env` dosyasında ve Grafana'nın sunucu tarafı veri proxy'sindedir; repoya, panele ya da tarayıcıya girmez.
- **Bölüşüm.** Harita paneli, canlı veri sunucusu ve E2E/CI İlkim'de; veri kaynağı, saatlik eğri paneli, yapay zekâ asistanı ve doğruluk deneyi Zeliha'da; tasarım kararlarını ve incelemeleri birlikte yaptık.

## Sınırlamalar (dürüst notlar)

- **UV değerleri bir tahmindir, ölçüm değildir.** Open-Meteo'nun hava modelinden gelir. Bulutları ve yerel koşulları tam yansıtmayabilir.
- **81 il merkezi noktası.** Harita il sınırlarını çizer ama her ilin değeri tek bir merkez noktasından alınır, ilin her yerini temsil etmez. Kabartma görünümündeki rakıma göre nokta nokta değerler de bir tahmindir.
- **Doğrulayıcı desen tabanlıdır.** Sayıları, saatleri, "en yüksek" ve "düşük olacağı" saatleri, UV aralığını, kategoriyi, ili, günü ve kişisel sayıları (SPF, dakika) denetler; ama cümleyi "anlamaz". Deneyde bilmediği ifade kalıplarını ("UV zirvesi 14:00", "saat 14'te", yazıyla sayı) yakalayamadığı görüldü. Asıl güvence, hesapların kodla yapılması ve şüphede şablona dönülmesidir.
- **Zaman kapsamı:** Yalnızca bugün, yarın ve öbür gün. Başka zaman ifadeleri reddedilir.
- **Yerler için il merkezinin verisi kullanılır.** "Taksim" ya da "Uludağ" için ayrı bir tahmin çekilmez; rakım notu DSÖ'nün genel kuralından yapılan bir tahmindir. Asistan yalnızca listedeki 90 yeri tanır; ilçe adlarının hepsi (973) bilerek eklenmedi, çünkü "Pazar", "Çay", "Güney" gibi günlük kelimelerle karışırlar. Doğruluk deneyindeki 30 soru bu özellikten önce yazılmıştır; yer soruları birim testlerinde sınanır (`src/assistant/__tests__/places.test.ts`).
- **Ücretsiz LLM modelleri** yoğun saatlerde sınırlanabilir (429) ve bazıları cevaptan önce "düşünerek" token harcar. Token sınırı 4000'dir; yine de boş ya da hatalı dönerse asistan şablon cevaba düşer.
- **Kış UV'si düşüktür.** Aralık ayında Türkiye'de harita çoğunlukla yeşil ve sarıdır, akşam ve gece UV 0'dır. Renk çeşitliliği için panelin örnek panosu 15 Temmuz tarihli **sahte** veri kullanır (gerçek veri değildir; panelin README'sinde açıklanmıştır). Deneydeki "summer" verisi de sentetiktir.
- **Open-Meteo ücretsiz katmanı** ticari olmayan kullanım içindir ve istek limitleri vardır. Veri, CC BY 4.0 lisansıyla, kaynak göstererek kullanılmıştır. Önbellek istek sayısını azaltır.
- **Canlı veri 5 dakikada bir yenilenir**, Open-Meteo'nun anlık değeri de 15 dakikalık adımlarla değişir; yani her mesajda değerler değişmeyebilir (mesaj numarası ve zamanı yine de artar). Akşam ve gece tüm illerde 0'dır. Sunucu yalnızca yerel ağda (localhost) çalışacak şekilde düşünülmüştür, kimlik doğrulaması yoktur.
- Eklentiler imzasız (unsigned) çalışır, Docker ortamında bu izin verilmiştir.

## Veri kaynakları

- UV verisi: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0)
- Harita: [Natural Earth](https://www.naturalearthdata.com/) (kamu malı)
- UV kategorileri: WHO, *Global Solar UV Index: A Practical Guide* (2002)

Uygulamadaki UV bilgileri genel bilgilendirme amaçlıdır, tıbbi tavsiye değildir.
