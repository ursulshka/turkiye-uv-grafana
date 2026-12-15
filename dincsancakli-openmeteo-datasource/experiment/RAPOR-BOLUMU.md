## Doğruluk deneyi: yapay zekâ UV konusunda uydurma yapıyor mu?

**Soru.** Bir dil modeli (LLM) UV değerleri hakkında soru yanıtlarken uydurma yapıyor mu? Bizim tasarımımız (soruyu önce kodla çözmek, verileri kodla hesaplamak, LLM'e yalnızca ifade ettirmek, çıkan metni doğrulamak) bunu ne kadar azaltıyor?

**Yöntem.** `dincsancakli-openmeteo-datasource/experiment/` klasöründe, tekrar çalıştırılabilir bir deney:

- 30 soru ve beklenen sonuçları çalıştırmadan önce elle yazıldı (net plan, günün bölümü, yazım farkları, eksik/geçersiz bilgi, kapsam dışı/kişisel soru, uç durum).
- Veri dondurulur: gerçek Open-Meteo tahmini bir kez indirilir (`snapshot.json`); yüksek UV'yi sınamak için ayrıca **sentetik** bir yaz günü kullanılır (gerçek veri değildir, raporda böyle etiketlenir).
- Doğru cevap, doğrulayıcıdan **bağımsız yazılmış bir denetçi** ile ham veriden hesaplanır (aralık min/max mi, tepe saati doğru mu, kategori, il, gün, SPF/yanma süresi gibi kişisel bilgi).
- Koşullar: **C0** sade LLM (veri yok) · **C1** LLM + doğrulanmış veriler, doğrulama yok · **C2** C1 + doğrulayıcı + şablon yedeği (sistemimiz).
- Model: `meta/muse-ember-1.1:free`, `temperature: 0`. Her soru 2 kez soruldu (aynı metin çıktığı için bağımsız örnek sayılmaz: 28 benzersiz metin).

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
