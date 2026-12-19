// Testler: node --test   (npm test)
// Birim testleri saf fonksiyonları, uçtan uca test ise gerçek sunucuyu başlatıp WebSocket istemcisiyle mesaj alır.
// Uçtan uca testte Open-Meteo yerine yerel bir test HTTP sunucusu kullanılır (OPEN_METEO_URL); bu yalnızca
// testin internetsiz çalışması içindir, sunucunun kendisi her zaman gerçek Open-Meteo'yu sorgular.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import WebSocket from 'ws';
import { buildUrl, parseOpenMeteo, uvMessage } from './lib.mjs';

const cities = JSON.parse(readFileSync(new URL('./cities.json', import.meta.url), 'utf8'));
const loc = (uv, time = '2026-12-20T12:00') => ({ current: { time, interval: 900, uv_index: uv, is_day: 1 } });

test('81 il, plakalar 1..81 ve tekrarsız', () => {
  assert.equal(cities.length, 81);
  assert.deepEqual(
    cities.map((c) => c.plate).sort((a, b) => a - b),
    Array.from({ length: 81 }, (_, i) => i + 1)
  );
});

test('tek istekte 81 konum sorulur', () => {
  const u = new URL(buildUrl(cities));
  assert.equal(u.searchParams.get('latitude').split(',').length, 81);
  assert.equal(u.searchParams.get('current'), 'uv_index,is_day');
  assert.equal(u.searchParams.get('timezone'), 'Europe/Istanbul');
});

test('cevap sırayla illere eşlenir, geçersiz değer atlanır', () => {
  const two = cities.slice(0, 3);
  const p = parseOpenMeteo([loc(4.567), loc(null), loc(2)], two);
  assert.equal(p.time, '2026-12-20T12:00');
  assert.deepEqual(
    p.values.map((v) => [v.plate, v.uv]),
    [
      [1, 4.57],
      [3, 2],
    ]
  );
});

test('konum sayısı tutmazsa ya da hiç değer yoksa hata verir (uydurmaz)', () => {
  assert.throws(() => parseOpenMeteo([loc(1)], cities.slice(0, 2)), /2 konum yerine 1/);
  assert.throws(() => parseOpenMeteo([loc('x'), loc(-1)], cities.slice(0, 2)), /hiç UV değeri yok/);
});

test('mesaj biçimi', () => {
  const m = uvMessage(7, { time: 't', values: [] }, new Date('2026-12-20T09:00:00Z'));
  assert.deepEqual(m, { type: 'uv', source: 'open-meteo', seq: 7, time: 't', fetchedAt: '2026-12-20T09:00:00.000Z', values: [] });
});

test('uçtan uca: sunucu veriyi çekip bağlanan panele WebSocket ile gönderir', async (t) => {
  let calls = 0;
  const http = createServer((req, res) => {
    calls++;
    const n = new URL(req.url, 'http://x').searchParams.get('latitude').split(',').length;
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(Array.from({ length: n }, (_, i) => loc(i === 6 ? 5.5 : 1))));
  });
  await new Promise((r) => http.listen(0, r));
  const port = 18765 + Math.floor(Math.random() * 1000);
  const child = spawn(process.execPath, ['server.mjs'], {
    cwd: new URL('.', import.meta.url),
    env: { ...process.env, PORT: String(port), OPEN_METEO_URL: `http://127.0.0.1:${http.address().port}/v1/forecast` },
    stdio: 'pipe',
  });
  t.after(() => {
    child.kill();
    http.close();
  });
  await new Promise((resolve, reject) => {
    child.stdout.on('data', (d) => d.toString().includes('#1 ') && resolve());
    child.on('exit', (code) => reject(new Error('sunucu kapandı: ' + code)));
  });

  const ws = new WebSocket(`ws://127.0.0.1:${port}`);
  const msgs = [];
  await new Promise((resolve, reject) => {
    ws.on('message', (d) => {
      msgs.push(JSON.parse(d.toString()));
      if (msgs.some((m) => m.type === 'uv')) {
        resolve();
      }
    });
    ws.on('error', reject);
  });
  ws.close();
  assert.equal(msgs[0].type, 'hello');
  const uv = msgs.find((m) => m.type === 'uv');
  assert.equal(uv.values.length, 81);
  assert.equal(uv.values.find((v) => v.plate === 7).uv, 5.5); // Antalya (7. sırada)
  assert.equal(calls, 1);
});
