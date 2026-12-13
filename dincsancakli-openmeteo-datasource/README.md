# Türkiye UV: Open-Meteo Veri Kaynağı (Grafana data source eklentisi)

**Developed by Zeliha Ece Sancaklı & İlkim Dinç** · MIS 233.01 Advanced Web Development · Boğaziçi Üniversitesi · Fall 2026

81 ilin UV indeksi tahminini [Open-Meteo](https://open-meteo.com/) API'sinden çeker ve Grafana'ya tablo (data frame) olarak verir. Haritayı `dincsancakli-uvmap-panel` eklentisi çizer. Eklenti ayrıca "UV asistanı" için güvenli bir yapay zekâ çağrısı sağlar.

## Ne yapar?

- **Tek istekle 81 il:** Open-Meteo'ya virgülle ayrılmış koordinatlarla tek istek atar, saat dilimi `Europe/Istanbul`. Bugün ve yarın (1-7 gün seçilebilir).
- **Saatlik UV** (`uv_hourly` çerçevesi): `time | city | plate | lat | lon | uv_index | uv_clear_sky`
- **Günlük en yüksek UV** (`uv_daily` çerçevesi): `time | city | plate | uv_max`
- **Önbellek (cache):** aynı sorgu 15 dakika (ayarlanabilir) boyunca tekrar API'ye gitmez; hatalar önbelleğe yazılmaz.
- **Hata yönetimi:** ağ hatası, 429 (limit), geçersiz yanıt durumlarında anlaşılır Türkçe/İngilizce mesaj; eksik değerler uydurulmaz (boş kalır).
- **Gizli API anahtarı:** yapay zekâ anahtarı `secureJsonData` içinde saklanır ve Grafana'nın veri proxy'si üzerinden eklenir. Tarayıcıya ve panele hiç gelmez.
- **Yapay zekâ asistanı (`askAssistant`):** "Yarın İzmir'de 14:00'te dışarıda olacağım" gibi cümleyi önce deterministik olarak çözer (il, gün, saat), cevabı gerçek verilerden hazırlar, LLM yalnızca cümleyi güzelleştirir. Cevaptaki her sayı ve saat doğrulanır; tutarsızsa şablon cevaba düşülür. Veri yoksa "veri yok" der. Tıbbi tavsiye vermez, yalnızca genel DSÖ kategorileri ve "tıbbi tavsiye değildir" notu içerir.

## Önemli: panelde sorgu modu `hourly` olmalı

Panel, UV alanı olarak `uv_index` bekler. `uv_daily` çerçevesinde böyle bir alan olmadığı için panel için sorgu modu **hourly** seçilmelidir (hazır dashboard zaten öyle).

## Kurulum

```bash
npm install
npm run build        # dist/ klasörünü üretir
npm run test:ci      # birim testleri
npm run typecheck
```

Grafana'yı iki eklentiyle birlikte başlatmak için repo kökündeki `docker-compose.yml` kullanılır (kök README'ye bak).

## Veri kaynağı ayarları (Connections → Data sources)

| Ayar | Anlamı |
| --- | --- |
| Cache (dakika) | Önbellek süresi, varsayılan 15 |
| AI base URL / model / API key | İsteğe bağlı. OpenAI uyumlu bir sohbet API'si. Boş bırakılırsa asistan şablon cevap verir |

## Veri ve lisans

Hava verisi: [Open-Meteo.com](https://open-meteo.com/), CC BY 4.0, ücretsiz katman yalnızca ticari olmayan kullanım içindir. UV değerleri bir **tahmin modelidir**, ölçüm değildir.
