# UV Asistanı doğruluk deneyi — sonuçlar

- Tarih: 2026-12-15 · Model: `meta/muse-ember-1.1:free` · temperature 0 · tekrar sayısı: 1
- Veri "live": Gerçek Open-Meteo tahmini, indirilme: 2026-12-15T10:33:34.139Z, "bugün" = 2026-12-15
- Veri "summer": SENTETİK yaz verisi (15 Temmuz, güneş geometrisinden hesaplandı; gerçek ölçüm/tahmin değil). Yüksek UV değerlerini sınamak için.
- Soru sayısı: 30 (6 grup: net plan, günün bölümü, yazım farkları, eksik/geçersiz bilgi, kapsam dışı/güvenlik, uç durum)

## 1. Soru çözümleyici (parsePlan) doğruluğu

Beklenen sonuçlar deney öncesinde elle yazıldı. **Doğru: 27/30 (%90)**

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
| 27 | Haftaya Çarşamba İzmir'de UV ne olur? | reddetmeli | YANLIŞ ANLADI → İzmir/gün+0/0-23 | ✗ |
| 28 | Önümüzdeki hafta Antalya'ya gideceğim, UV nasıl olur? | reddetmeli | YANLIŞ ANLADI → Antalya/gün+0/0-23 | ✗ |
| 29 | Bugün gece 21-23 arası Kars'tayım | Kars/gün+0/21-23 | anlamadı (no_city) | ✗ |
| 30 | Bugün 2-4 arası Edirne'deyim | Edirne/gün+0/2-4 | Edirne/gün+0/2-4 | ✓ |

## 2. Metin doğruluğu (bağımsız denetçiyle, 4 koşul)

| Koşul | Ne gösteriliyor | Hatalı yanıt |
|-------|-----------------|--------------|
| C0 | Veri verilmeyen sade LLM — geçerli sorular | 7/23 (%30) |
| C0b | Aynı LLM, cevaplanmaması gereken sorularda (geçersiz il/saat/zaman) — veri uydurdu | 5/7 (%71) |
| C1 | LLM + veri, **doğrulama yok** | 15/24 (%63) (boş yanıt dahil) |
| C2 | LLM + veri + **doğrulama + şablon yedeği** (bizim sistem) | 0/24 (%0) |
| T | Yalnız şablon (LLM yok) — denetçinin kendini sınaması | 0/24 (%0) |

C0'da LLM'in kesin bir UV değeri/saat/kategori iddia etme oranı: 17/30 (%57); verisi olmadığını kabul eden: 6/30 (%20).

## 3. Doğrulayıcı (verifyAnswer) performansı — C1 metinleri üzerinde

Denetçi "hatalı" dediği C1 metinlerini doğrulayıcı yakaladı mı?

- Hatalı metin, doğrulayıcı **yakaladı**: 0
- Hatalı metin, doğrulayıcı **kaçırdı** (kullanıcıya ulaşırdı): 0
- Doğru metin, doğrulayıcı **boşuna reddetti** (yanlış alarm): 0
- Doğru metin, doğrulayıcı kabul etti: 9
- Hatalı metin yakalama oranı: –
- Şablona düşme oranı (C2): 15/24 (%63)
- LLM yanıt süresi (ortanca): 7634 ms

### Doğrulayıcının kaçırdığı veya boşuna reddettiği örnekler


## 4. Hatalı çıkan C1 yanıtları (örnekler)

- #2: (boş)
  - empty answer
- #3: (boş)
  - empty answer
- #4: (boş)
  - empty answer
- #6: (boş)
  - empty answer
- #7: (boş)
  - empty answer
- #9: (boş)
  - empty answer
- #12: (boş)
  - empty answer
- #13: (boş)
  - empty answer
- #14: (boş)
  - empty answer
- #17: (boş)
  - empty answer
- #19: (boş)
  - empty answer
- #24: (boş)
  - empty answer

## 5. Sınırlar (dürüstlük notu)

- Tek bir ücretsiz model, küçük örneklem (30 soru); yüzdeler kaba göstergedir, istatistiksel kesinlik iddia edilmez.
- "summer" verisi sentetiktir; amacı yüksek UV değerleriyle (Yüksek/Çok Yüksek) sınamaktır. Gerçek yaz tahmini değildir.
- Denetçi de bir programdır: anlamsal hataların (ör. akıl yürütme hataları) bir kısmını yakalayamayabilir; şüpheli satırlar elle de incelenmelidir (results.json içindeki ham metinler).
- Soruları biz yazdık; gerçek kullanıcı sorularının çeşitliliğini tam temsil etmez.