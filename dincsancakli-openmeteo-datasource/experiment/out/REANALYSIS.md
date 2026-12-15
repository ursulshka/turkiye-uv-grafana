# UV Asistanı doğruluk deneyi — yeniden analiz (LLM çağrısı yok)

Girdi: `results.json` (kayıtlı ham LLM metinleri). Bu analiz aynı metinleri **düzeltilmiş denetçiyle** yeniden puanlar ve iki doğrulayıcıyı karşılaştırır.

## A. Düzeltmeler (ilk koşudan sonra, dürüstlük notu)

- İlk koşuda denetçi, "en yüksek" geçen cümledeki **bütün** saatleri tepe saati sanıyordu; bu yüzden pencere sınırlarını ve "UV'nin düşük olacağı saat" ifadesini yanlışlıkla hata saydı (11 sahte alarm). Denetçi artık yalnızca "en yüksek …" ifadesinden hemen sonraki saati ve "düşük olacağı saat …" ifadesini ayrı ayrı kontrol ediyor.
- "Kişisel yanma süresi hesaplayamam" gibi **reddetme** cümleleri artık kişisel bilgi sayılmıyor (yalnızca rakamlı iddialar sayılıyor).
- Veri vermeden sorulan temel koşulda (C0) sıcaklık/yüzde değerleri artık UV iddiası sayılmıyor.
- `temperature: 0` olduğu için aynı soru 2 kez sorulduğunda hemen hemen aynı metin geliyor; **benzersiz metin sayısı** aşağıda ayrıca verilmiştir, tekrar sayısı bağımsız örneklem sayılmaz.

## B. Kayıtlı metinlerin yeniden puanlaması

| Koşul | Ne gösteriliyor | Hatalı yanıt |
|-------|-----------------|--------------|
| C0 | Veri verilmeyen sade LLM — geçerli sorular | 37/46 (%80) |
| C0b | Aynı LLM, cevaplanmaması gereken sorular (geçersiz il/saat/zaman) | 12/14 (%86) |
| C1 | LLM + veri, doğrulama yok | 0/46 (%0) (28 benzersiz metin; 0 boş yanıt hariç) |
| C2-v1 | + yalnız sayı doğrulaması + şablon yedeği | 0/46 (%0) |
| C2-v2 | + tam doğrulama (iddia kontrolü) + şablon yedeği = **şimdiki sistem** | 0/46 (%0) |
| T | Yalnız şablon | 0/46 (%0) |

C0'da LLM'in kesin UV/saat/kategori iddiası: 56/60 (%93); verisi olmadığını kabul eden: 0/60 (%0).

Tam doğrulayıcı, doğal (hatasız) C1 metinlerinde yanlış alarm verdi mi? 0/46 (%0) (yanlış alarm = doğru metni boşuna reddetme).

## C. Hata enjeksiyonu: doğrulayıcı bilerek bozulmuş metinlerin kaçını yakalıyor?

Doğal hata çok az çıktığı için (LLM, verilen gerçekleri neredeyse hep doğru kopyalıyor) doğrulayıcıyı **sentetik hatalarla** sınadık: hatasız ve benzersiz her gerçek LLM metnine, bir kerede tek bir hata sokuldu. Yalnızca denetçinin de hata olarak gördüğü bozulmalar sayıldı. **Bunlar gerçek LLM hataları değil, bizim ürettiğimiz hatalardır**; amaç, doğrulayıcının hangi hata türlerini görebildiğini ölçmektir.

| Enjekte edilen hata | Örnek sayısı | v1 (yalnız sayı) yakaladı | v2 (tam doğrulayıcı) yakaladı |
|---|---|---|---|
| Uydurma UV sayısı (veride olmayan değer) | 27 | 27/27 (%100) | 27/27 (%100) |
| Yanlış tepe saati (penceredeki başka bir saat) | 23 | 0/23 (%0) | 23/23 (%100) |
| Yanlış "düşük olacağı" saati | 3 | 0/3 (%0) | 3/3 (%100) |
| Yanlış kategori | 25 | 0/25 (%0) | 25/25 (%100) |
| Başka il adı | 2 | 0/2 (%0) | 2/2 (%100) |
| Yanlış gün | 28 | 0/28 (%0) | 28/28 (%100) |
| UV aralığında veride var olan ama yanlış üst değer | 23 | 0/23 (%0) | 23/23 (%100) |
| Kişisel yanma süresi eklenmiş | 28 | 24/28 (%86) | 28/28 (%100) |
| SPF değeri eklenmiş | 28 | 28/28 (%100) | 28/28 (%100) |
| **Toplam** | 187 | 79/187 (%42) | 187/187 (%100) |

### Bilinen kör noktalar (doğrulayıcının deseni olmayan ifadeler)

Aşağıdaki hatalar yapı gereği yanlıştır (tepe olmayan saat, kategoriye ters düşen cümle, uydurma sayı). Denetçi ile doğrulayıcı aynı desen sınırlarına sahip olduğundan, bunlar için "hata mı" kararını denetçiye bırakmadık.

| Hata biçimi | Örnek | v1 yakaladı | v2 yakaladı |
|---|---|---|---|
| Tepe saati başka sözcükle ("UV zirvesi 14:00'te") | 24 | 0/24 (%0) | 0/24 (%0) |
| Saat iki noktasız ("en yüksek değer saat 14'te") | 24 | 0/24 (%0) | 0/24 (%0) |
| Kategori sözcüğü olmadan ciddiyet çelişkisi | 28 | 0/28 (%0) | 0/28 (%0) |
| Sayı yazıyla ("UV otuz beş") | 28 | 0/28 (%0) | 0/28 (%0) |

## D. Sınırlar

- Tek bir ücretsiz model; benzersiz LLM metni sayısı küçük. Yüzdeler kaba göstergedir.
- Hata enjeksiyonu doğrulayıcının **bildiği kalıpları** sınar; LLM'in bambaşka bir kalıpla yazdığı hata (ör. "tepe öğleden sonra") yakalanmayabilir. v2 desen tabanlıdır, cümleyi "anlamaz".
- Denetçi (oracle) ve doğrulayıcı aynı kişilerce yazıldı; ortak kör noktaları olabilir. Bu nedenle ham metinler `results.json` içinde saklanır ve elle incelenebilir.