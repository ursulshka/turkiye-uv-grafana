# Türkiye UV Asistanı: Grafana Eklentileri

**Developed by İlkim Dinç & Zeliha Ece Sancaklı**
MIS 233.01 Advanced Web Development · Boğaziçi Üniversitesi · Fall 2026

Türkiye'nin 81 ilinde UV indeksini gösteren, Grafana için iki eklentiden oluşan bir proje:

| Klasör | Eklenti | Geliştiren |
|---|---|---|
| [`dincsancakli-uvmap-panel`](dincsancakli-uvmap-panel) | **Panel eklentisi:** UV değerlerini DSÖ renk skalasıyla gösteren Türkiye haritası, zaman kaydırıcısı ve tooltip | İlkim Dinç |
| `dincsancakli-openmeteo-datasource` *(yakında)* | **Veri kaynağı eklentisi:** Open-Meteo'dan illerin saatlik UV verisini ve tahminini çeker | Zeliha Ece Sancaklı |

![Türkiye UV Haritası](dincsancakli-uvmap-panel/src/img/screenshot.png)

## Hızlı başlangıç

Gerekenler: Node.js 24+ ve Docker Desktop.

```bash
cd dincsancakli-uvmap-panel
npm install
npm run dev               # bu pencere açık kalsın
docker compose up -d      # yeni bir terminalde
```

Ardından tarayıcıda http://localhost:3000 adresini aç ve **Dashboards → Türkiye UV Haritası**'na git.

Ayrıntılar, veri formatı ve lisanslar için her eklentinin kendi README dosyasına bak.

## Yol haritası

- [x] Panel: 81 il haritası, DSÖ renkleri, zaman kaydırıcısı, tooltip, panel ayarları, testler
- [ ] Veri kaynağı: Open-Meteo, il listesi, tahmin verisi, saat dilimi, hata yönetimi
- [ ] Panel: ayarlanabilir uyarı eşiği ve uyarı kartları
- [ ] AI asistanı: "Şu saatlerde dışarı çıkacağım" sorusuna Grafana verisine dayalı, DSÖ kategorili cevap (tıbbi tavsiye değildir)
- [ ] Demo videosu (YouTube)

## Veri kaynakları

- UV verisi: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0)
- Harita: [Natural Earth](https://www.naturalearthdata.com/) (kamu malı)
- UV kategorileri: WHO, *Global Solar UV Index: A Practical Guide* (2002)
