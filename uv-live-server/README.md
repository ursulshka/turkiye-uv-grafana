# uv-live-server: Türkiye UV canlı veri sunucusu (WebSocket)

**Developed by İlkim Dinç & Zeliha Ece Sancaklı** · MIS 233 · Fall 2026

Open-Meteo'dan 81 il merkezinin **anlık UV değerini** (`current=uv_index`, 15 dakikalık adım) düzenli aralıklarla çeker ve `dincsancakli-uvmap-panel` harita paneline **WebSocket** ile gönderir. Taklit ya da sabit veri yoktur: her `uv` mesajı gerçek bir Open-Meteo isteğinin sonucudur.

## Başlatma

```bash
# Depo kökünde, Grafana ile birlikte (önerilen)
docker compose up -d
docker compose logs -f uv-live      # her veri çekişinde bir satır yazar

# ya da elle (Node.js 20+)
cd uv-live-server
npm install
npm start                           # ws://localhost:8765
```

| Ortam değişkeni | Varsayılan | Açıklama |
| --- | --- | --- |
| `PORT` | `8765` | WebSocket portu |
| `POLL_SECONDS` | `300` | Open-Meteo'nun kaç saniyede bir sorgulanacağı (en az 60) |
| `OPEN_METEO_URL` | Open-Meteo forecast API | Yalnızca testler için değiştirilir |

Elle denemek için tarayıcı konsolunda:

```js
const ws = new WebSocket('ws://localhost:8765'); ws.onmessage = (e) => console.log(JSON.parse(e.data));
```

## Mesajlar

| `type` | Ne zaman | İçerik |
| --- | --- | --- |
| `hello` | Bağlanınca | `server`, `pollSeconds`, `cities` (81) |
| `uv` | Her başarılı veri çekişinde; yeni bağlanana son veri hemen | `seq` (sıra no), `time` (Open-Meteo değer zamanı, Türkiye saati), `fetchedAt` (sunucunun çektiği an), `values: [{plate, name, uv, isDay}]` |
| `error` | Open-Meteo'ya ulaşılamazsa | `message`, `retryInSeconds` (60). Değer uydurulmaz; panel son gerçek veriyi gösterir |

## Dosyalar

- `server.mjs`: WebSocket sunucusu, zamanlayıcı, yayın, ping ile kopan bağlantı temizliği
- `lib.mjs`: saf fonksiyonlar (Open-Meteo adresi, cevabı okuma, mesaj biçimi)
- `cities.json`: 81 il merkezi (veri kaynağı eklentisindeki listeyle aynı)
- `test.mjs`: `npm test`. 5 birim testi ve 1 uçtan uca test: sunucu başlatılır, bir WebSocket istemcisi bağlanıp 81 ilin verisini alır. Bu testte internet gerekmesin diye Open-Meteo yerine yerel bir test HTTP sunucusu kullanılır.

Veri: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0). Genel bilgilendirme amaçlıdır, tıbbi tavsiye değildir.
