// Türkiye UV canlı veri sunucusu (WebSocket)
// Developed by İlkim Dinç & Zeliha Ece Sancaklı · MIS 233 · Fall 2026
//
// Open-Meteo'dan 81 il merkezinin anlık UV değerini düzenli aralıklarla çeker ve bağlı tüm
// Grafana panellerine WebSocket ile gönderir. Sabit ya da taklit veri yoktur: her mesaj gerçek
// bir Open-Meteo isteğinin sonucudur. Çekilemezse "error" mesajı gider, değer uydurulmaz.
//
// Başlatma:  npm install && npm start          (ya da depo kökünde: docker compose up -d)
// Ayarlar:   PORT (8765), POLL_SECONDS (300), OPEN_METEO_URL (varsayılan Open-Meteo forecast API)
import { readFileSync } from 'node:fs';
import { WebSocketServer } from 'ws';
import { buildUrl, parseOpenMeteo, uvMessage } from './lib.mjs';

const PORT = Number(process.env.PORT) || 8765;
const POLL_SECONDS = Math.max(60, Number(process.env.POLL_SECONDS) || 300);
const RETRY_SECONDS = 60;
const cities = JSON.parse(readFileSync(new URL('./cities.json', import.meta.url), 'utf8'));
const url = buildUrl(cities, process.env.OPEN_METEO_URL || undefined);

let seq = 0;
let latest = null; // son başarılı UV mesajı; yeni bağlanan panel bunu hemen alır
let timer = null;

const wss = new WebSocketServer({ port: PORT });
const log = (...a) => console.log(new Date().toISOString(), ...a);

function send(ws, msg) {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}
function broadcast(msg) {
  for (const ws of wss.clients) {
    send(ws, msg);
  }
}

async function poll() {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'turkiye-uv-live-server (MIS 233 student project)' } });
    if (!res.ok) {
      throw new Error(`Open-Meteo HTTP ${res.status}`);
    }
    const parsed = parseOpenMeteo(await res.json(), cities);
    latest = uvMessage(++seq, parsed, new Date());
    broadcast(latest);
    const max = parsed.values.reduce((a, v) => (v.uv > a.uv ? v : a));
    log(`#${seq} ${parsed.time} · ${parsed.values.length} il · en yüksek ${max.name} ${max.uv} · ${wss.clients.size} panel`);
    schedule(POLL_SECONDS);
  } catch (e) {
    log('Open-Meteo hatası:', e.message);
    broadcast({ type: 'error', message: `Veri çekilemedi: ${e.message}`, retryInSeconds: RETRY_SECONDS });
    schedule(RETRY_SECONDS);
  }
}
function schedule(seconds) {
  clearTimeout(timer);
  timer = setTimeout(poll, seconds * 1000);
}

wss.on('connection', (ws, req) => {
  log('panel bağlandı:', req.socket.remoteAddress, `(${wss.clients.size} bağlı)`);
  send(ws, { type: 'hello', server: 'turkiye-uv-live', pollSeconds: POLL_SECONDS, cities: cities.length });
  if (latest) {
    send(ws, latest);
  }
  ws.isAlive = true;
  ws.on('pong', () => (ws.isAlive = true));
  ws.on('close', () => log(`panel ayrıldı (${wss.clients.size} bağlı)`));
});

// Kopan bağlantıları temizle (30 sn'de bir ping)
const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, 30000);

wss.on('listening', () => {
  log(`WebSocket sunucusu ws://localhost:${PORT} adresinde, Open-Meteo her ${POLL_SECONDS} sn'de bir sorgulanıyor`);
  poll();
});

function shutdown() {
  clearInterval(heartbeat);
  clearTimeout(timer);
  wss.close(() => process.exit(0));
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
