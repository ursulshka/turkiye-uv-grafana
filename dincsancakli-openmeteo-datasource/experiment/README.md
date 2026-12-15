# Doğruluk deneyi (30 soru)

Soru: **Yapay zekâ metni (LLM) UV değerleri konusunda uydurma yapıyor mu, ve bizim doğrulama katmanı bunu ne kadar engelliyor?**

## Neyi ölçüyoruz

| Koşul | Ne gösteriliyor |
|-------|-----------------|
| **C0** | Sade LLM, sadece soru verilir (veri yok) — "ChatGPT gibi sor" tabanı |
| **C1** | LLM + Open-Meteo'dan hesaplanan doğrulanmış veriler (FACTS), **doğrulama yok** |
| **C2** | C1 + `verifyAnswer` + şablon yedeği = **bizim sistem** |
| **T** | Yalnızca şablon (LLM yok) — denetçinin kendini sınaması |

Ayrıca (1) soru çözümleyicinin (`parsePlan`) 30 sorudaki doğruluğu ve (2) `verifyAnswer`'ın bağımsız denetçiye göre kaçırdığı/yanlış alarm verdiği örnekler raporlanır.

## Yöntem (kısa)

- 30 soru ve **beklenen** sonuçlar (il, gün, saat aralığı / "reddetmeli") çalıştırmadan önce elle yazıldı: `questions.ts`.
- Veri deney boyunca **dondurulur**: gerçek Open-Meteo tahmini bir kez indirilip `snapshot.json`'a kaydedilir ("live"); yüksek UV değerlerini sınamak için ayrıca **sentetik** bir yaz günü kullanılır ("summer", `synthetic.ts`, gerçek veri değildir ve raporda böyle etiketlenir).
- Doğru cevap (ground truth) `oracle.ts` içinde ham veriden **ayrı bir kodla** hesaplanır; denetçi `verifyAnswer`'dan farklı ve daha sıkıdır (aralık = min/max mi, en yüksek saat doğru mu, kategori doğru mu, başka il/gün var mı, SPF/yanma süresi gibi kişisel bilgi var mı).
- LLM `temperature: 0`, `max_tokens: 1500` ile çağrılır (uygulamadaki ayarla aynı).

## Çalıştırma (Mac, repo klasöründe)

```bash
cd dincsancakli-openmeteo-datasource

# 1) Kendini sına (LLM'siz, sahte model; dakikalar değil saniyeler sürer)
npx --yes tsx experiment/run.ts --mock

# 2) Gerçek deney: .env'deki anahtarı bu terminale yükle (anahtar ekrana yazılmaz)
set -a; source ../.env; set +a
npx --yes tsx experiment/run.ts            # ~5-15 dk (ücretsiz model sınırlı)
```

Seçenekler: `--repeats 3` (her soruyu 3 kez sor), `--delay 5000` (çağrılar arası ms), `--refresh` (veri anlık görüntüsünü yenile), `--only 1,5,24` (yalnız bu sorular).

Çıktı: `experiment/out/RESULTS.md` (özet rapor), `results.json` (ham LLM metinleri dahil), `results.csv`.
`snapshot.json` ve `out/` repoya konur (kanıt). `out-mock/` yalnızca self-test içindir, konmaz.

## Yeniden analiz (LLM çağrısı yok)

Gerçek koşudan sonra, kayıtlı ham LLM metinleri üzerinde denetçiyi/doğrulayıcıyı yeniden çalıştırmak ve hata enjeksiyonu yapmak için:

```bash
npx --yes tsx experiment/reanalyze.ts experiment/out/results.json   # -> experiment/out/REANALYSIS.md
```

`RAPOR-BOLUMU.md`, ana README'ye eklenebilecek hazır bölümdür.
