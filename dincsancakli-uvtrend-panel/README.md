# Türkiye UV Saatlik Eğri (panel)

**Developed by İlkim Dinç & Zeliha Ece Sancaklı** · MIS 233 · Fall 2026

Seçilen ilin saatlik UV tahminini çizgi grafikte gösterir. Harita panelinin (`dincsancakli-uvmap-panel`) tamamlayıcısıdır: harita "tüm Türkiye, tek saat", bu panel "tek il, tüm saatler" sorusunu cevaplar.

## Özellikler

- DSÖ (WHO) renk bantları: 0-2 Düşük, 3-5 Orta, 6-7 Yüksek, 8-10 Çok yüksek, 11+ Aşırı (UV en yakın tam sayıya yuvarlanarak sınıflanır).
- Her günün **tepe noktası ve saati** (ör. "4,5 · 12:00"). Eşitlikte ilk saat.
- **"Şimdi" çizgisi** ve "Bugün / Yarın" gün etiketleri (Türkiye saati, UTC+3).
- Açık gökyüzü (bulutsuz) tahmini kesikli çizgi olarak: arada fark varsa bulutların etkisidir.
- Fareyle gezinince saat, değer ve kategori.
- Pano değişkeniyle birlikte çalışır: açılır listeden il seçince grafik değişir.
- Veri yoksa ya da il bulunamazsa açıklayıcı mesaj gösterir; boş (null) UV değerleri atlanır, değer uydurulmaz.

## Kullanım

1. Veri kaynağı: **Türkiye UV (Open-Meteo)** (`dincsancakli-openmeteo-datasource`).
2. Sorgu: Veri = **Sadece saatlik**, Şehirler = bir il (`7` ya da `Antalya`) ya da pano değişkeni `$city`, Tahmin günü = 2-3.
3. Panel ayarları: il (boşsa veride gelen ilk il), DSÖ bantları, açık gökyüzü çizgisi, şimdi çizgisi, günlük tepe noktaları.

Beklenen veri biçimi (veri kaynağının ürettiği "uzun tablo"): `time | city | plate | lat | lon | uv_index | uv_clear_sky`. `uv_index` alanı olmayan çerçeveler (ör. günlük özet) atlanır.

## Geliştirme

```bash
npm install
npm run build      # dist/ üretir (Grafana'ya bağlanan klasör)
npm run test:ci    # birim testleri
npm run typecheck
npm run lint
```

UV değerleri hava modelinin **tahminidir**, ölçüm değildir; genel bilgilendirme amaçlıdır, tıbbi tavsiye değildir.
