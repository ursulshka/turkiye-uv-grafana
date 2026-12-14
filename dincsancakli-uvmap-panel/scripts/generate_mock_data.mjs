/**
 * SAHTE (örnek) UV verisi üretir ve Grafana'nın açılışta yüklediği örnek dashboard'a koyar.
 *
 * Neden? Kişi 1'in Open-Meteo veri kaynağı hazır olana kadar panel bu veriyle geliştirilir.
 * Veri, ortak formattadır:  time | city | plate | lat | lon | uv_index
 *
 * Değerler rastgele değil; güneşin her ildeki gerçek yüksekliğinden hesaplanan
 * açık hava UV tahmini (yaklaşık formül: UV ≈ 12.5 · cos(zenit)^2.42) ve
 * ile göre biraz bulut etkisiyle üretilir. Yine de GERÇEK ÖLÇÜM DEĞİLDİR.
 *
 * Çalıştırma:  node scripts/generate_mock_data.mjs [YYYY-MM-DD]
 * Varsayılan tarih: 2026-07-15 (örnek bir yaz günü)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const cities = JSON.parse(readFileSync(join(ROOT, 'src/data/cities.json'), 'utf8'));
const date = process.argv[2] ?? '2026-07-15';
const TZ_OFFSET_H = 3; // Europe/Istanbul = UTC+3 (yaz saati uygulaması yok)

const rad = (d) => (d * Math.PI) / 180;

function dayOfYear(d) {
  const start = Date.UTC(d.getUTCFullYear(), 0, 0);
  return Math.floor((d.getTime() - start) / 86400000);
}

/** Güneşin zenit açısının kosinüsü (basit astronomik formül). */
function cosZenith(lat, lon, utcMs) {
  const d = new Date(utcMs);
  const n = dayOfYear(d);
  const decl = rad(23.44) * Math.sin(rad((360 / 365) * (n - 81)));
  const utcHours = d.getUTCHours() + d.getUTCMinutes() / 60;
  const solarTime = utcHours + lon / 15;
  const hourAngle = rad(15 * (solarTime - 12));
  return Math.sin(rad(lat)) * Math.sin(decl) + Math.cos(rad(lat)) * Math.cos(decl) * Math.cos(hourAngle);
}

// Tekrarlanabilir "rastgele" sayı (her çalıştırmada aynı sonuç çıksın diye)
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const rows = ['time,city,plate,lat,lon,uv_index'];
for (const c of cities) {
  const rnd = seeded(c.plate * 7919);
  // Karadeniz kıyısı genelde daha bulutlu
  const baseCloud = c.lat > 40.7 ? 0.7 + 0.15 * rnd() : 0.88 + 0.12 * rnd();
  for (let h = 0; h < 24; h++) {
    const local = `${date}T${String(h).padStart(2, '0')}:00:00+03:00`;
    const utcMs = Date.parse(`${date}T00:00:00Z`) + (h - TZ_OFFSET_H) * 3600000;
    const mu = cosZenith(c.lat, c.lon, utcMs);
    const cloud = Math.min(1, baseCloud + 0.08 * (rnd() - 0.5));
    const uv = mu > 0 ? 12.5 * Math.pow(mu, 2.42) * cloud : 0;
    rows.push(`${local},${c.name},${c.plate},${c.lat},${c.lon},${uv.toFixed(1)}`);
  }
}
const csv = rows.join('\n');
writeFileSync(join(ROOT, 'provisioning/mock-uv-data.csv'), csv + '\n');

const dashboard = {
  annotations: { list: [] },
  editable: true,
  graphTooltip: 0,
  links: [],
  panels: [
    {
      id: 1,
      type: 'dincsancakli-uvmap-panel',
      title: `Türkiye UV Haritası (örnek veri: ${date})`,
      gridPos: { h: 20, w: 24, x: 0, y: 0 },
      datasource: { type: 'grafana-testdata-datasource', uid: 'trlxrdZVk' },
      targets: [
        {
          refId: 'A',
          datasource: { type: 'grafana-testdata-datasource', uid: 'trlxrdZVk' },
          scenarioId: 'csv_content',
          csvContent: csv,
        },
      ],
      options: {
        displayMode: 'relief',
        showLabels: false,
        showLegend: true,
        showAlerts: true,
        alertThreshold: 8,
        showAssistant: true,
      },
    },
  ],
  refresh: '',
  schemaVersion: 39,
  tags: ['uv', 'mis233'],
  time: { from: 'now-24h', to: 'now' },
  timezone: 'Europe/Istanbul',
  title: 'Türkiye UV Haritası',
  uid: 'turkiye-uv',
  version: 1,
};
writeFileSync(join(ROOT, 'provisioning/dashboards/dashboard.json'), JSON.stringify(dashboard, null, 2) + '\n');
console.log(`${rows.length - 1} satır üretildi (${cities.length} il × 24 saat), tarih: ${date}`);
