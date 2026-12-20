# Changelog

## 1.3.2

- Uyarı kartında iller DSÖ'nün tam sayı UV indeksiyle listelenir, ölçülen değer parantezde (ör. "Kars 3 (2.9)"); "3 ve üstü" başlığı altında 2.9 görünüp yanlış anlaşılmasın

## 1.3.1

- Sorgu hata verirse (ör. internet yok, Open-Meteo'ya ulaşılamadı) üst çubukta hatanın kendisi yazar; ilk yüklemede "Yükleniyor…"
- Küçük panelde (ör. panel düzenleme ekranı) harita artık kaybolmuyor: en az 220 px yüksekliğinde kalır, gerekirse panelin içi kaydırılır
- Uçtan uca (Playwright) testleri genişletildi: 3D/2D geçişi, ile tıklama, WebSocket canlı veri; GitHub Actions'ta her push'ta gerçek Grafana'da çalışır

## 1.3.0

- Canlı veri (WebSocket): panel, depo kökündeki `uv-live-server`'dan 81 ilin anlık UV değerini WebSocket ile alır. Kullanıcı saat seçmedikçe harita canlı değeri gösterir ("Canlı · 12:15"); kaydırıcı, oynat ya da asistan tahmine geçirir, "Canlı" düğmesi geri getirir
- Üst çubukta bağlantı durumu ve mesaj numarası; sunucu kapalıysa panel tahmini göstermeye devam eder ve artan aralıklarla yeniden bağlanır
- Yeni panel ayarları: "Canlı veri (WebSocket)" aç/kapat ve sunucu adresi

## 1.2.4

- Yakınlaşınca kabartma netleşir: ekranda görünen bölge 4 kat çözünürlüklü arazi karolarıyla (~240 m/piksel, 78 karo) yeniden çizilir; vadiler ve sırtlar seçilir hale gelir
- Karolar yalnızca yakınlaşınca ve yalnızca görünen bölge için yüklenir; genel görünüm eskisi gibi tek görüntü
- İl sınırları ve şehir noktaları yakınlaşınca kalınlaşmıyor
- Kıyı çizgisi her katmanda il sınırlarından çiziliyor (kabartma ile sınırlar birebir örtüşür)

## 1.2.3

- Bir ile tıklayınca harita o ile yumuşakça yakınlaşır, diğer iller kararır; üstte ilin adı, UV'si ve merkez rakımı çıkar (2D ve 3D)
- Asistanın cevabındaki il de otomatik olarak büyütülür
- Denize ya da × düğmesine tıklayınca tüm Türkiye'ye dönülür (çift tıkla yakınlaştırma kaldırıldı, yerini il tıklaması aldı)

## 1.2.2

- AI cevap kartında yer adı: "Uludağ (Bursa) · yarın · 12:00–15:00"
- Örnek sorulara "Yarın Uludağ'da kayak yapacağım" eklendi

## 1.2.1

- Varsayılan görünüm kabartma (3D); düz harita (2D) sağ üstteki düğmeyle seçilebilir

## 1.2.0

- Kabartma (3D) görünüm: gerçek arazi verisiyle (SRTM/EU-DEM) gölgeli kabartma; göller, nehirler, il sınırları, şehir merkezleri
- UV il il değil nokta nokta: il değerlerinden ağırlıklı ortalama + DSÖ rakım düzeltmesi (her 1000 m'de ~%11)
- Yakınlaştırma (tekerlek, +/−, çift tık) ve sürükleyerek gezinme; bilgi kutusunda noktanın rakımı ve tahmini UV'si
- Haritanın üstünde 2D | 3D düğmesi
- AI kutusu: AI'ın yazdığı ve veriyle uyuşmayan sayılar gösteriliyor (Zeliha Ece Sancaklı'nın önerisi)
- İl bilgi kutusunda il merkezi rakımı

## 1.1.0

- Uyarı eşiği ve DSÖ önerili uyarı kartları (varsayılan eşik 3)
- Otomatik yenilemede güncel saate geçme, "Şimdi" düğmesi, son güncellenme saati
- AI asistanı arayüzü: soru kutusu, cevap kartı, haritada plandaki il ve saate gitme
- UV alanı olmayan çerçeveler (ör. günlük çerçeve) atlanıyor

## 1.0.0 (Unreleased)

Initial release.
