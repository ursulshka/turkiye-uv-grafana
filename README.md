# Türkiye UV Asistanı: Grafana Eklentileri

**Developed by İlkim Dinç & Zeliha Ece Sancaklı**
MIS 233.01 Advanced Web Development · Boğaziçi Üniversitesi · Fall 2026

Türkiye'nin 81 ilinde UV indeksini canlı Open-Meteo verisiyle gösteren, Grafana için iki eklentiden oluşan bir proje:

| Klasör | Eklenti | Geliştiren |
| --- | --- | --- |
| [`dincsancakli-uvmap-panel`](dincsancakli-uvmap-panel) | **Panel:** 81 il haritası, DSÖ renkleri, zaman kaydırıcısı, tooltip, gezinilebilir kabartma (3D) harita, rakıma göre nokta nokta UV tahmini, uyarı eşiği ve uyarı kartları, otomatik yenileme, AI asistanı arayüzü | İlkim Dinç |
| [`dincsancakli-openmeteo-datasource`](dincsancakli-openmeteo-datasource) | **Veri kaynağı:** Open-Meteo'dan saatlik ve günlük UV tahmini, önbellek, hata yönetimi, API anahtarı gizli tutulan AI asistanı | Zeliha Ece Sancaklı |

![Türkiye UV Haritası, kabartma (3D) görünüm](dincsancakli-uvmap-panel/src/img/screenshot.png)

_Kabartma (3D) görünüm, canlı Open-Meteo verisi, 14 Aralık 2026 12:00. Renkler il verisinden ve DSÖ rakım kuralından tahmin edilir: yüksek kesimlerde UV daha yüksektir (sarı)._

## Kurulum (panel + veri kaynağı, canlı Open-Meteo verisi)

Gerekenler: Node.js 24+ ve Docker Desktop. Repo kökünde:

```bash
# 1) Panel
cd dincsancakli-uvmap-panel && npm install && npm run build && cd ..

# 2) Veri kaynağı
cd dincsancakli-openmeteo-datasource && npm install && npm run build && cd ..

# 3) (İsteğe bağlı) yapay zekâ anahtarı: .env.example dosyasını .env olarak kopyala ve doldur.
#    .env dosyası git'e GİTMEZ. Boş bırakılırsa asistan, veriden üretilen şablon cevabı verir.
cp .env.example .env

# 4) Grafana'yı iki eklentiyle başlat
docker compose up -d
```

Sonra http://localhost:3000 adresini aç. Giriş gerekmez. Ana sayfa **Türkiye UV Haritası (canlı Open-Meteo verisi)** panosudur ve 15 dakikada bir yenilenir.

Kodda değişiklik yaptıktan sonra ilgili klasörde `npm run build` çalıştırıp tarayıcıyı yenilemek yeterlidir. Geliştirirken `npm run build` yerine `npm run dev` de kullanılabilir. Grafana'yı kapatmak için repo kökünde `docker compose down` yaz.

Panelin kendi örnek (sahte veri) panosu ve veri formatı için [`dincsancakli-uvmap-panel/README.md`](dincsancakli-uvmap-panel/README.md), veri kaynağının ayrıntıları için [`dincsancakli-openmeteo-datasource/README.md`](dincsancakli-openmeteo-datasource/README.md) dosyasına bak.

## Yol haritası

- [x] Panel: 81 il haritası, DSÖ renkleri, zaman kaydırıcısı, tooltip, panel ayarları, testler
- [x] Veri kaynağı: Open-Meteo, il listesi, tahmin verisi, saat dilimi, önbellek, hata yönetimi, testler
- [x] Panel: ayarlanabilir uyarı eşiği ve DSÖ önerili uyarı kartları
- [x] Panel: otomatik yenilemede güncel saate geçme ve son güncellenme saati
- [x] AI asistanı (veri kaynağı tarafı): plan cümlesini anlama, veriden doğrulanmış cevap, gizli API anahtarı
- [x] AI asistanı (panel tarafı): soru kutusu, cevap kartı, haritada plandaki il ve saate gitme
- [ ] Demo videosu (YouTube)

## Veri kaynakları

- UV verisi: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0)
- Harita: [Natural Earth](https://www.naturalearthdata.com/) (kamu malı)
- UV kategorileri: WHO, *Global Solar UV Index: A Practical Guide* (2002)

Uygulamadaki UV bilgileri genel bilgilendirme amaçlıdır, tıbbi tavsiye değildir.
