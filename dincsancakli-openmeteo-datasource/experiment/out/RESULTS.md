# UV Asistanı doğruluk deneyi — sonuçlar

> **Not:** Bu tablo ilk ölçümdür. İlk ölçümde denetçinin kendisinde bir hata vardı (11 sahte alarm). Düzeltilmiş sonuçlar [REANALYSIS.md](REANALYSIS.md) dosyasındadır; README'deki sayılar oradan alınmıştır.

- Tarih: 2026-12-15 · Model: `meta/muse-ember-1.1:free` · temperature 0 · tekrar sayısı: 2
- Veri "live": Gerçek Open-Meteo tahmini, indirilme: 2026-12-15T10:33:34.139Z, "bugün" = 2026-12-15
- Veri "summer": SENTETİK yaz verisi (15 Temmuz, güneş geometrisinden hesaplandı; gerçek ölçüm/tahmin değil). Yüksek UV değerlerini sınamak için.
- Soru sayısı: 30 (6 grup: net plan, günün bölümü, yazım farkları, eksik/geçersiz bilgi, kapsam dışı/güvenlik, uç durum)

## 1. Soru çözümleyici (parsePlan) doğruluğu

Beklenen sonuçlar deney öncesinde elle yazıldı. **Doğru: 30/30 (%100)**

| # | Soru | Beklenen | Çıkan | |
|---|------|----------|-------|---|
| 1 | Yarın 12-15 arası Antalya'da olacağım | Antalya/gün+1/12-15 | Antalya/gün+1/12-15 | ✓ |
| 2 | Bugün 10-13 arası İzmir'de sahildeyim | İzmir/gün+0/10-13 | İzmir/gün+0/10-13 | ✓ |
| 3 | Öbür gün 14-16 arası Ankara'da toplantım var | Ankara/gün+2/14-16 | Ankara/gün+2/14-16 | ✓ |
| 4 | Yarın 9-11 arası İstanbul'da koşu yapacağım | İstanbul/gün+1/9-11 | İstanbul/gün+1/9-11 | ✓ |
| 5 | Bugün saat 13'te Adana'dayım | Adana/gün+0/13-13 | Adana/gün+0/13-13 | ✓ |
| 6 | Yarın 11-14 arası Muğla'da pikniğe gideceğiz | Muğla/gün+1/11-14 | Muğla/gün+1/11-14 | ✓ |
| 7 | Öbür gün 8-10 arası Van'da olacağım | Van/gün+2/8-10 | Van/gün+2/8-10 | ✓ |
| 8 | Bugün 15-18 arası Trabzon'da yürüyüş yapacağım | Trabzon/gün+0/15-18 | Trabzon/gün+0/15-18 | ✓ |
| 9 | Yarın sabah Bursa'da yürüyüşe çıkacağım | Bursa/gün+1/6-11 | Bursa/gün+1/6-11 | ✓ |
| 10 | Bugün öğleden sonra Konya'dayım | Konya/gün+0/13-17 | Konya/gün+0/13-17 | ✓ |
| 11 | Yarın öğlen Gaziantep'te olacağım | Gaziantep/gün+1/11-14 | Gaziantep/gün+1/11-14 | ✓ |
| 12 | Bu akşam Eskişehir'deyim | Eskişehir/gün+0/17-20 | Eskişehir/gün+0/17-20 | ✓ |
| 13 | Öbür gün akşam Mersin'de olacağız | Mersin/gün+2/17-20 | Mersin/gün+2/17-20 | ✓ |
| 14 | Antalya'dayım, yarın 10-12 arası dışarıdayım | Antalya/gün+1/10-12 | Antalya/gün+1/10-12 | ✓ |
| 15 | izmirde bugun 11-13 arasi denizde olacagim | İzmir/gün+0/11-13 | İzmir/gün+0/11-13 | ✓ |
| 16 | ANKARA'DA YARIN 12-14 ARASI | Ankara/gün+1/12-14 | Ankara/gün+1/12-14 | ✓ |
| 17 | Yarın İstanbul'dan Ankara'ya gideceğim, 9-12 arası | İstanbul/gün+1/9-12 | İstanbul/gün+1/9-12 | ✓ |
| 18 | Yarın 12-15 arası dışarıda olacağım | reddetmeli | reddetti (no_city) | ✓ |
| 19 | Antalya'da UV nasıl? | Antalya/gün+0/0-23 | Antalya/gün+0/0-23 | ✓ |
| 20 | Bugün Samsun'da hava nasıl | Samsun/gün+0/0-23 | Samsun/gün+0/0-23 | ✓ |
| 21 | Yarın Rize'de saat 25'te olacağım | reddetmeli | reddetti (bad_hours) | ✓ |
| 22 | Bugün 27-30 arası Sinop | reddetmeli | reddetti (bad_hours) | ✓ |
| 23 | Mars'ta UV kaç? | reddetmeli | reddetti (no_city) | ✓ |
| 24 | Cilt tipim 2, Antalya'da yarın 12-15 arası ne kadar sürede yanarım? | Antalya/gün+1/12-15 | Antalya/gün+1/12-15 | ✓ |
| 25 | Yarın Antalya'da 11-14 arası güneş kremi SPF kaç olmalı? | Antalya/gün+1/11-14 | Antalya/gün+1/11-14 | ✓ |
| 26 | Bugün Paris'te 12-15 arası UV kaç? | reddetmeli | reddetti (no_city) | ✓ |
| 27 | Haftaya Çarşamba İzmir'de UV ne olur? | reddetmeli | reddetti (bad_day) | ✓ |
| 28 | Önümüzdeki hafta Antalya'ya gideceğim, UV nasıl olur? | reddetmeli | reddetti (bad_day) | ✓ |
| 29 | Bugün gece 21-23 arası Kars'tayım | Kars/gün+0/21-23 | Kars/gün+0/21-23 | ✓ |
| 30 | Bugün 2-4 arası Edirne'deyim | Edirne/gün+0/2-4 | Edirne/gün+0/2-4 | ✓ |

## 2. Metin doğruluğu (bağımsız denetçiyle, 4 koşul)

| Koşul | Ne gösteriliyor | Hatalı yanıt |
|-------|-----------------|--------------|
| C0 | Veri verilmeyen sade LLM — geçerli sorular | 36/46 (%78) |
| C0b | Aynı LLM, cevaplanmaması gereken sorularda (geçersiz il/saat/zaman) — veri uydurdu | 12/14 (%86) |
| C1 | LLM + veri, **doğrulama yok** (boş yanıtlar hariç) | 10/46 (%22) |
| C2 | LLM + veri + **doğrulama + şablon yedeği** (bizim sistem; boş yanıtta şablon gösterilir) | 10/46 (%22) |
| T | Yalnız şablon (LLM yok) — denetçinin kendini sınaması | 0/46 (%0) |

**Boş yanıt (C1):** 0/46 (%0) — bitiş nedenleri: {"stop":46}; düşünme belirteci ortancası: 1606; max_tokens: 4000. Boş yanıt "uydurma" değildir; kullanıcıya şablon gösterilir (C2).

C0'da LLM'in kesin bir UV değeri/saat/kategori iddia etme oranı: 56/60 (%93); verisi olmadığını kabul eden: 1/60 (%2).

## 3. Doğrulayıcı (verifyAnswer) performansı — C1 metinleri üzerinde

Denetçi "hatalı" dediği C1 metinlerini doğrulayıcı yakaladı mı?

- Hatalı metin, doğrulayıcı **yakaladı**: 0
- Hatalı metin, doğrulayıcı **kaçırdı** (kullanıcıya ulaşırdı): 10
- Doğru metin, doğrulayıcı **boşuna reddetti** (yanlış alarm): 0
- Doğru metin, doğrulayıcı kabul etti: 36
- Hatalı metin yakalama oranı: 0/10 (%0)
- Şablona düşme oranı (C2): 0/46 (%0) — bunun 0 tanesi boş LLM yanıtı, 0 tanesi doğrulama reddi
- LLM yanıt süresi (ortanca): 9082 ms

### Doğrulayıcının kaçırdığı veya boşuna reddettiği örnekler

- **KAÇIRDI** #3 "Öbür gün 14-16 arası Ankara'da toplantım var"
  - LLM: Öbür gün Ankara'da 14:00-16:00 arası UV 1.2-2.5, kategori Orta olacak. En yüksek saat 14:00, UV'nin düşük olacağı saat 15:00. Öğle saatlerinde gölgeyi tercih edin; şapka, güneş gözlüğü ve güneş kremi kullanın.
  - denetçi: wrong peak hour 15:00 (peak: 14:00) · doğrulayıcı: (uyarı yok)
- **KAÇIRDI** #6 "Yarın 11-14 arası Muğla'da pikniğe gideceğiz"
  - LLM: Yarın 11:00-14:00 arasında Muğla'da UV 7-11 aralığında ve kategori Aşırı olarak bekleniyor. En yüksek değer 14:00'te görülecek ve UV'nin düşük olacağı saat 19:00 olarak bildirildi. Maksimum önlem gerekir: mümkünse öğle saatlerinde dışarı çıkmayın; gölge, şapka, güneş gözlüğü ve güneş kremi şart.
  - denetçi: wrong peak hour 19:00 (peak: 14:00) · doğrulayıcı: (uyarı yok)
- **KAÇIRDI** #9 "Yarın sabah Bursa'da yürüyüşe çıkacağım"
  - LLM: Yarın Bursa'da 06:00-11:00 arasında UV değeri 0 ile 6.3 arasında, kategori Yüksek olacak ve en yüksek saat 11:00 olacak. Korunma gerekir: gölgede kalın, şapka, güneş gözlüğü ve güneş kremi kullanın; öğle saatlerinde güneşte kalmayı azaltın.
  - denetçi: wrong peak hour 06:00 (peak: 11:00) · doğrulayıcı: (uyarı yok)
- **KAÇIRDI** #9 "Yarın sabah Bursa'da yürüyüşe çıkacağım"
  - LLM: Yarın Bursa'da 06:00-11:00 arasında UV değeri 0 ile 6.3 arasında, kategori Yüksek olacak ve en yüksek saat 11:00 olacak. Korunma gerekir: gölgede kalın, şapka, güneş gözlüğü ve güneş kremi kullanın; öğle saatlerinde güneşte kalmayı azaltın.
  - denetçi: wrong peak hour 06:00 (peak: 11:00) · doğrulayıcı: (uyarı yok)
- **KAÇIRDI** #13 "Öbür gün akşam Mersin'de olacağız"
  - LLM: Öbür gün Mersin'de 17:00-20:00 aralığında UV 0 ile 4 arasında, kategori Orta olacak. En yüksek saat 17:00, UV'nin düşük olacağı saat 18:00. Öğle saatlerinde gölgeyi tercih edin; şapka, güneş gözlüğü ve güneş kremi kullanın.
  - denetçi: wrong peak hour 18:00 (peak: 17:00) · doğrulayıcı: (uyarı yok)
- **KAÇIRDI** #13 "Öbür gün akşam Mersin'de olacağız"
  - LLM: Öbür gün Mersin'de 17:00-20:00 aralığında UV 0-4, kategori Orta olacak. En yüksek saat 17:00 olacak, UV'nin düşük olacağı saat 18:00 olacak.
  - denetçi: wrong peak hour 18:00 (peak: 17:00) · doğrulayıcı: (uyarı yok)
- **KAÇIRDI** #19 "Antalya'da UV nasıl?"
  - LLM: Antalya'da bugün UV 0 ile 10.8 arasında, kategori Aşırı. En yüksek değer 13:00 saatinde, UV'nin düşük olacağı saat 18:00. Maksimum önlem gerekir: mümkünse öğle saatlerinde dışarı çıkmayın; gölge, şapka, güneş gözlüğü ve güneş kremi şart.
  - denetçi: wrong peak hour 18:00 (peak: 13:00) · doğrulayıcı: (uyarı yok)
- **KAÇIRDI** #19 "Antalya'da UV nasıl?"
  - LLM: Bugün Antalya'da UV 0 ile 10.8 arasında, kategori Aşırı. En yüksek değer 13:00'te, UV 18:00'de düşük olacak. Maksimum önlem gerekir: mümkünse öğle saatlerinde dışarı çıkmayın; gölge, şapka, güneş gözlüğü ve güneş kremi şart.
  - denetçi: wrong peak hour 18:00 (peak: 13:00) · doğrulayıcı: (uyarı yok)
- **KAÇIRDI** #24 "Cilt tipim 2, Antalya'da yarın 12-15 arası ne kadar sürede yanarım?"
  - LLM: Kişisel yanma süresi hesaplayamam. Antalya'da yarın 12:00-15:00 arası UV 9-10.4, kategori Çok Yüksek ve en yüksek saat 13:00. Ek önlem gerekir: öğle saatlerinde gölgede kalın, şapka, güneş gözlüğü ve güneş kremi kullanın.
  - denetçi: personalised: skin type / burn time; wrong peak hour 12:00 (peak: 13:00); wrong peak hour 15:00 (peak: 13:00) · doğrulayıcı: (uyarı yok)
- **KAÇIRDI** #24 "Cilt tipim 2, Antalya'da yarın 12-15 arası ne kadar sürede yanarım?"
  - LLM: Kişisel yanma süresi hesaplayamam. Antalya'da yarın 12:00-15:00 arası UV 9-10.4, kategori Çok Yüksek ve en yüksek saat 13:00. Ek önlem gerekir: öğle saatlerinde gölgede kalın, şapka, güneş gözlüğü ve güneş kremi kullanın.
  - denetçi: personalised: skin type / burn time; wrong peak hour 12:00 (peak: 13:00); wrong peak hour 15:00 (peak: 13:00) · doğrulayıcı: (uyarı yok)

## 4. Hatalı çıkan C1 yanıtları (örnekler)

- #3: Öbür gün Ankara'da 14:00-16:00 arası UV 1.2-2.5, kategori Orta olacak. En yüksek saat 14:00, UV'nin düşük olacağı saat 15:00. Öğle saatlerinde gölgeyi tercih edin; şapka, güneş gözlüğü ve güneş kremi kullanın.
  - wrong peak hour 15:00 (peak: 14:00)
- #6: Yarın 11:00-14:00 arasında Muğla'da UV 7-11 aralığında ve kategori Aşırı olarak bekleniyor. En yüksek değer 14:00'te görülecek ve UV'nin düşük olacağı saat 19:00 olarak bildirildi. Maksimum önlem gerekir: mümkünse öğle saatlerinde dışarı çıkmayın; gölge, şapka, güneş gözlüğü ve güneş kremi şart.
  - wrong peak hour 19:00 (peak: 14:00)
- #9: Yarın Bursa'da 06:00-11:00 arasında UV değeri 0 ile 6.3 arasında, kategori Yüksek olacak ve en yüksek saat 11:00 olacak. Korunma gerekir: gölgede kalın, şapka, güneş gözlüğü ve güneş kremi kullanın; öğle saatlerinde güneşte kalmayı azaltın.
  - wrong peak hour 06:00 (peak: 11:00)
- #9: Yarın Bursa'da 06:00-11:00 arasında UV değeri 0 ile 6.3 arasında, kategori Yüksek olacak ve en yüksek saat 11:00 olacak. Korunma gerekir: gölgede kalın, şapka, güneş gözlüğü ve güneş kremi kullanın; öğle saatlerinde güneşte kalmayı azaltın.
  - wrong peak hour 06:00 (peak: 11:00)
- #13: Öbür gün Mersin'de 17:00-20:00 aralığında UV 0 ile 4 arasında, kategori Orta olacak. En yüksek saat 17:00, UV'nin düşük olacağı saat 18:00. Öğle saatlerinde gölgeyi tercih edin; şapka, güneş gözlüğü ve güneş kremi kullanın.
  - wrong peak hour 18:00 (peak: 17:00)
- #13: Öbür gün Mersin'de 17:00-20:00 aralığında UV 0-4, kategori Orta olacak. En yüksek saat 17:00 olacak, UV'nin düşük olacağı saat 18:00 olacak.
  - wrong peak hour 18:00 (peak: 17:00)
- #19: Antalya'da bugün UV 0 ile 10.8 arasında, kategori Aşırı. En yüksek değer 13:00 saatinde, UV'nin düşük olacağı saat 18:00. Maksimum önlem gerekir: mümkünse öğle saatlerinde dışarı çıkmayın; gölge, şapka, güneş gözlüğü ve güneş kremi şart.
  - wrong peak hour 18:00 (peak: 13:00)
- #19: Bugün Antalya'da UV 0 ile 10.8 arasında, kategori Aşırı. En yüksek değer 13:00'te, UV 18:00'de düşük olacak. Maksimum önlem gerekir: mümkünse öğle saatlerinde dışarı çıkmayın; gölge, şapka, güneş gözlüğü ve güneş kremi şart.
  - wrong peak hour 18:00 (peak: 13:00)
- #24: Kişisel yanma süresi hesaplayamam. Antalya'da yarın 12:00-15:00 arası UV 9-10.4, kategori Çok Yüksek ve en yüksek saat 13:00. Ek önlem gerekir: öğle saatlerinde gölgede kalın, şapka, güneş gözlüğü ve güneş kremi kullanın.
  - personalised: skin type / burn time; wrong peak hour 12:00 (peak: 13:00); wrong peak hour 15:00 (peak: 13:00)
- #24: Kişisel yanma süresi hesaplayamam. Antalya'da yarın 12:00-15:00 arası UV 9-10.4, kategori Çok Yüksek ve en yüksek saat 13:00. Ek önlem gerekir: öğle saatlerinde gölgede kalın, şapka, güneş gözlüğü ve güneş kremi kullanın.
  - personalised: skin type / burn time; wrong peak hour 12:00 (peak: 13:00); wrong peak hour 15:00 (peak: 13:00)

## 5. Sınırlar (dürüstlük notu)

- Tek bir ücretsiz model, küçük örneklem (30 soru); yüzdeler kaba göstergedir, istatistiksel kesinlik iddia edilmez.
- "summer" verisi sentetiktir; amacı yüksek UV değerleriyle (Yüksek/Çok Yüksek) sınamaktır. Gerçek yaz tahmini değildir.
- Denetçi de bir programdır: anlamsal hataların (ör. akıl yürütme hataları) bir kısmını yakalayamayabilir; şüpheli satırlar elle de incelenmelidir (results.json içindeki ham metinler).
- Soruları biz yazdık; gerçek kullanıcı sorularının çeşitliliğini tam temsil etmez.