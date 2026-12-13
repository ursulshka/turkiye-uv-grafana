## Birleşik kurulum (panel + veri kaynağı, canlı Open-Meteo verisi)

Gerekenler: Node.js 24+ ve Docker Desktop. Repo kökünde:

```bash
# 1) Panel
cd dincsancakli-uvmap-panel && npm install && npm run build && cd ..

# 2) Veri kaynağı
cd dincsancakli-openmeteo-datasource && npm install && npm run build && cd ..

# 3) (İsteğe bağlı) yapay zekâ anahtarı: .env.example dosyasını .env olarak kopyala ve doldur.
#    .env dosyası git'e GİTMEZ. Boş bırakılırsa asistan şablon cevap verir.
cp .env.example .env

# 4) Grafana'yı iki eklentiyle başlat
docker compose up
```

Sonra http://localhost:3000 adresini aç. Giriş gerekmez. Ana sayfa **Türkiye UV Haritası (canlı Open-Meteo verisi)** panosudur.
Panelin kendi örnek (sahte veri) panosu için `dincsancakli-uvmap-panel` klasöründeki README'ye bak.

### Eklentiler

| Klasör | Eklenti | Yazan |
| --- | --- | --- |
| `dincsancakli-uvmap-panel` | Panel: 81 il haritası, DSÖ renkleri, zaman kaydırıcısı, tooltip | İlkim Dinç |
| `dincsancakli-openmeteo-datasource` | Veri kaynağı: Open-Meteo, önbellek, hata yönetimi, gizli anahtarlı AI çağrısı | Zeliha Ece Sancaklı |
