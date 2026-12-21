# Demo videosu

**Developed by İlkim Dinç & Zeliha Ece Sancaklı** · MIS 233 · Fall 2026

🎬 **YouTube:** https://youtu.be/bdwFSWJMRLo

Video, projenin ekran kaydıdır (yaklaşık 5,5 dakika, 1,5 kat hızlandırılmış). Sırayla şunları gösterir: harita ve DSÖ renkleri, 3D kabartma ve ile tıklama, WebSocket ile canlı veri (sunucu logu ve sunucuyu yeniden başlatınca panelin kendi kendine yeniden bağlanması), yapay zekâ asistanı, Zeliha'nın saatlik eğri paneli, README'deki bonus tablosu ve GitHub Actions testleri.

## Ekrandaki açıklamalar

Videoda konuşma yok; her bölümün başında ekranın üstünde kısa Türkçe açıklamalar çıkar. Açıklamalar [`yazilar.ass`](yazilar.ass) dosyasındadır (ASS altyazı biçimi, Poppins yazı tipi) ve ffmpeg ile videoya gömülmüştür. Zamanlar ham kaydın normal hızına göredir; hızlandırma, açıklamalar gömüldükten sonra yapıldı.

## Müzik: özgün techno parçası (La minör, 128 BPM)

Videonun arka plan müziğini **kendimiz ürettik.** Hazır ses örneği (sample) ya da başka bir şarkıdan parça kullanılmadı; bütün sesler kodla sıfırdan sentezlendi. Bu yüzden YouTube'da telif sorunu çıkmaz.

| | |
| --- | --- |
| Tür | Techno |
| Tempo | 128 BPM |
| Ton | **La minör** (A minor) |
| Akor dizisi | Am · F · C · G (her akor 2 ölçü) |
| Süre | Videoyla aynı, 5:33 |
| Üretim | [`make_techno.py`](make_techno.py): Python, NumPy ve SciPy |

**Nasıl yapıldı:**
- **Kick:** frekansı hızla düşen bir sinüs (150 Hz'den 45 Hz'e), başta kısa bir "tık" sesi.
- **Hi-hat ve clap:** filtrelenmiş beyaz gürültü. Clap üç kısa patlamadan oluşur ve kısa bir yankısı vardır.
- **Bas:** akorun kök notasından testere dişi dalga, alçak geçiren filtreyle yumuşatılmış, 16'lık notalarla "yuvarlanan" bir ritim.
- **Akorlar ve arpej:** hafifçe akort farkı verilmiş testere dişi dalgalar; arpejin sağ ve sol kanalda gidip gelen bir yankısı (ping-pong) var.
- **Sidechain:** kick her vurduğunda bas, akor ve arpej bir anlığına kısılır; techno'daki "pompalama" hissi buradan gelir.
- **Bölümler:** giriş (yalnızca kick ve hi-hat) → bas ve clap eklenir → tam bölüm → iki kez kick'in sustuğu sakin bir ara → tam bölüm → yavaşça kapanan çıkış.

**Yeniden üretmek için:**

```bash
pip install numpy scipy
python3 make_techno.py          # techno.wav (rastgelelik sabit tohumlu: her seferinde aynı parça)
```

## Videonun hazırlanışı (ffmpeg)

```bash
# 1) Ekran kaydına açıklamaları göm (1920 genişlik, 30 kare/sn)
ffmpeg -i kayit.mov -t 499 -vf "fps=30,scale=1920:-2,subtitles=yazilar.ass" -c:v libx264 -crf 21 -an demo.mp4
# 2) 1,5 kat hızlandır
ffmpeg -i demo.mp4 -vf "setpts=PTS/1.5,fps=30" -c:v libx264 -crf 21 -an demo-1.5x.mp4
# 3) Müziği ekle (ses seviyesi arka plan için 7 dB kısıldı)
ffmpeg -i techno.wav -af "volume=-7dB" -c:a aac -b:a 192k techno.m4a
ffmpeg -i demo-1.5x.mp4 -i techno.m4a -map 0:v -map 1:a -c copy -shortest demo-final.mp4
```
