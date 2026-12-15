import { DataFrame } from '@grafana/data';

/** DSÖ (WHO) UV kategorileri; UV en yakın tam sayıya yuvarlanarak sınıflanır (0-2, 3-5, 6-7, 8-10, 11+). */
export interface UvCategory {
  key: 'low' | 'moderate' | 'high' | 'veryHigh' | 'extreme';
  label: string;
  color: string;
  /** Bu kategorinin başladığı yuvarlanmış UV değeri */
  from: number;
}

export const UV_CATEGORIES: UvCategory[] = [
  { key: 'low', label: 'Düşük', color: '#4eb400', from: 0 },
  { key: 'moderate', label: 'Orta', color: '#f7e400', from: 3 },
  { key: 'high', label: 'Yüksek', color: '#f85900', from: 6 },
  { key: 'veryHigh', label: 'Çok Yüksek', color: '#d8001d', from: 8 },
  { key: 'extreme', label: 'Aşırı', color: '#998cff', from: 11 },
];

export function uvCategory(uv: number): UvCategory {
  const v = Math.round(uv);
  let found = UV_CATEGORIES[0];
  for (const c of UV_CATEGORIES) {
    if (v >= c.from) {
      found = c;
    }
  }
  return found;
}

/** 7,3 gibi Türkçe ondalık; tam sayılar ondalıksız ("4"). */
export function fmtUv(uv: number): string {
  const r = Math.round(uv * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1).replace('.', ',');
}

export interface TrendPoint {
  /** epoch ms */
  time: number;
  uv: number;
  clear: number | null;
}

export interface CitySeries {
  city: string;
  plate?: number;
  points: TrendPoint[];
}

const TIME_NAMES = ['time', 'zaman', 'timestamp'];
const CITY_NAMES = ['city', 'il', 'name', 'sehir', 'şehir'];
const PLATE_NAMES = ['plate', 'plaka'];
const UV_NAMES = ['uv_index', 'uv', 'uvindex'];
const CLEAR_NAMES = ['uv_clear_sky', 'uv_index_clear_sky', 'clear_sky'];

export function normalizeName(s: string): string {
  return s
    .replace(/İ/g, 'i')
    .replace(/I/g, 'ı')
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ş/g, 's')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim();
}

function find(frame: DataFrame, names: string[]) {
  return frame.fields.find((f) => names.includes(normalizeName(f.config?.displayName ?? f.name)));
}

function millis(v: unknown): number {
  if (typeof v === 'number') {
    return v;
  }
  if (v instanceof Date) {
    return v.getTime();
  }
  if (typeof v === 'string') {
    return Date.parse(v);
  }
  return NaN;
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/**
 * Veri çerçevelerinden (uzun tablo: time | city | plate | ... | uv_index | uv_clear_sky) il bazında saatlik seriler çıkarır.
 * uv_index alanı olmayan çerçeveler (ör. günlük özet) atlanır. Boş (null) UV değerleri atlanır, uydurulmaz.
 */
export function framesToSeries(frames: DataFrame[]): CitySeries[] {
  const byKey = new Map<string, CitySeries>();
  for (const frame of frames) {
    const t = find(frame, TIME_NAMES);
    const uv = find(frame, UV_NAMES);
    if (!t || !uv) {
      continue;
    }
    const city = find(frame, CITY_NAMES);
    const plate = find(frame, PLATE_NAMES);
    const clear = find(frame, CLEAR_NAMES);
    for (let i = 0; i < frame.length; i++) {
      const value = num(uv.values[i]);
      const time = millis(t.values[i]);
      if (value === null || !Number.isFinite(time)) {
        continue;
      }
      const name = city ? String(city.values[i]) : (frame.name ?? 'UV');
      const p = plate ? (num(plate.values[i]) ?? undefined) : undefined;
      const key = p !== undefined ? `p${p}` : `n${normalizeName(name)}`;
      let s = byKey.get(key);
      if (!s) {
        s = { city: name, plate: p, points: [] };
        byKey.set(key, s);
      }
      s.points.push({ time, uv: value, clear: clear ? num(clear.values[i]) : null });
    }
  }
  const out = [...byKey.values()];
  out.forEach((s) => s.points.sort((a, b) => a.time - b.time));
  return out;
}

/** Ayardaki il (plaka ya da ad) varsa onu, yoksa ilk seriyi seçer. */
export function pickSeries(
  series: CitySeries[],
  city: string
): { series: CitySeries | null; multiple: boolean; notFound: boolean } {
  if (series.length === 0) {
    return { series: null, multiple: false, notFound: false };
  }
  const wanted = city.trim();
  if (wanted !== '') {
    const asPlate = Number(wanted);
    const hit = series.find(
      (s) => (Number.isInteger(asPlate) && s.plate === asPlate) || normalizeName(s.city) === normalizeName(wanted)
    );
    return { series: hit ?? null, multiple: series.length > 1, notFound: !hit };
  }
  const sorted = [...series].sort((a, b) => (a.plate ?? 999) - (b.plate ?? 999));
  return { series: sorted[0], multiple: series.length > 1, notFound: false };
}

const istanbulParts = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Istanbul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Türkiye saatine göre {date: 'YYYY-MM-DD', hour}. Türkiye yıl boyu UTC+3'tür. */
export function istanbulClock(ms: number): { date: string; hour: number; minute: number } {
  const p: Record<string, string> = {};
  for (const part of istanbulParts.formatToParts(new Date(ms))) {
    p[part.type] = part.value;
  }
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), minute: Number(p.minute) };
}

export interface DayPeak {
  date: string;
  point: TrendPoint;
}

/** Her günün (Türkiye saatiyle) en yüksek UV noktası; eşitlikte ilk saat. UV 0 olan günlerde tepe yoktur. */
export function dailyPeaks(points: TrendPoint[]): DayPeak[] {
  const best = new Map<string, TrendPoint>();
  for (const p of points) {
    const d = istanbulClock(p.time).date;
    const cur = best.get(d);
    if (!cur || p.uv > cur.uv) {
      best.set(d, p);
    }
  }
  return [...best.entries()]
    .filter(([, p]) => p.uv > 0)
    .map(([date, point]) => ({ date, point }))
    .sort((a, b) => a.point.time - b.point.time);
}
