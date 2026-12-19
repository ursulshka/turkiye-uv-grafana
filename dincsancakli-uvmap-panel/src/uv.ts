import { DataFrame, FieldType } from '@grafana/data';

/**
 * DSÖ (WHO) UV indeksi kategorileri.
 * Kaynak: WHO, "Global Solar UV Index: A Practical Guide" (2002).
 * Renkler DSÖ'nün önerdiği standart renklerdir.
 */
export interface UvCategory {
  key: 'low' | 'moderate' | 'high' | 'veryHigh' | 'extreme';
  label: string;
  range: string;
  color: string;
}

export const UV_CATEGORIES: UvCategory[] = [
  { key: 'low', label: 'Düşük', range: '0–2', color: '#4eb400' },
  { key: 'moderate', label: 'Orta', range: '3–5', color: '#f7e400' },
  { key: 'high', label: 'Yüksek', range: '6–7', color: '#f85900' },
  { key: 'veryHigh', label: 'Çok Yüksek', range: '8–10', color: '#d8001d' },
  { key: 'extreme', label: 'Aşırı', range: '11+', color: '#998cff' },
];

/** UV değerini DSÖ kategorisine çevirir. DSÖ değeri en yakın tam sayıya yuvarlayarak sınıflar. */
export function uvCategory(uv: number): UvCategory {
  const v = Math.round(uv);
  if (v <= 2) {
    return UV_CATEGORIES[0];
  }
  if (v <= 5) {
    return UV_CATEGORIES[1];
  }
  if (v <= 7) {
    return UV_CATEGORIES[2];
  }
  if (v <= 10) {
    return UV_CATEGORIES[3];
  }
  return UV_CATEGORIES[4];
}

/**
 * DSÖ'nün UV seviyesine göre GENEL koruma önerileri (kişisel tavsiye değildir).
 * Kaynak: WHO, "Global Solar UV Index: A Practical Guide" (2002), koruma şeması:
 *   0–2  -> koruma gerekmez
 *   3–7  -> koruma gerekir
 *   8+   -> ekstra koruma gerekir
 */
export function whoAdvice(uv: number): string {
  const v = Math.round(uv);
  if (v <= 2) {
    return 'Koruma gerekmez; dışarıda güvenle vakit geçirilebilir.';
  }
  if (v <= 7) {
    return 'Koruma gerekir: öğle saatlerinde gölge arayın; gömlek, şapka ve güneş kremi kullanın.';
  }
  return 'Ekstra koruma gerekir: öğle saatlerinde dışarıda kalmaktan kaçının, mutlaka gölge arayın; gömlek, şapka ve güneş kremi şart.';
}

export interface AlertCity {
  plate: number;
  name: string;
  uv: number;
}

/**
 * Seçili saatte UV değeri eşiğin üstünde olan illeri, en yüksekten başlayarak döndürür.
 * DSÖ değerleri tam sayıya yuvarlayarak sınıfladığı için karşılaştırma da yuvarlanmış değerle yapılır.
 */
export function citiesOverThreshold(
  uvByPlate: Map<number, number>,
  names: Map<number, string>,
  threshold: number
): AlertCity[] {
  const out: AlertCity[] = [];
  uvByPlate.forEach((uv, plate) => {
    if (Math.round(uv) >= threshold) {
      out.push({ plate, uv, name: names.get(plate) ?? String(plate) });
    }
  });
  return out.sort((a, b) => b.uv - a.uv || a.plate - b.plate);
}

/** Ortak veri formatındaki tek bir satır: bir ilin bir andaki UV değeri. */
export interface UvRecord {
  time: number; // epoch milisaniye
  plate?: number;
  city?: string;
  uv: number;
}

// Alan adları için kabul edilen yazımlar (Kişi 1'in veri kaynağıyla anlaşılan ortak format:
// time | city | plate | lat | lon | uv_index)
const TIME_NAMES = ['time', 'zaman', 'timestamp'];
const CITY_NAMES = ['city', 'il', 'name', 'sehir', 'şehir'];
const PLATE_NAMES = ['plate', 'plaka'];
const UV_NAMES = ['uv_index', 'uv', 'uvindex', 'value'];

/** Türkçe karakterleri sadeleştirip küçük harfe çevirir: "İzmir" -> "izmir", "Şırnak" -> "sirnak". */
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
    .replace(/â/g, 'a')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim();
}

function findField(frame: DataFrame, names: string[]) {
  return frame.fields.find((f) => names.includes(normalizeName(f.config?.displayName ?? f.name)));
}

function toMillis(v: unknown): number {
  if (typeof v === 'number') {
    return v;
  }
  if (typeof v === 'string') {
    const n = Number(v);
    return Number.isFinite(n) && v.trim() !== '' ? n : Date.parse(v);
  }
  if (v instanceof Date) {
    return v.getTime();
  }
  return NaN;
}

/**
 * Grafana'dan gelen veri çerçevelerini (DataFrame) UvRecord listesine çevirir.
 *
 * İki biçim desteklenir:
 *  1) Uzun tablo: her satırda time, city/plate ve uv_index sütunları.
 *  2) İl başına ayrı zaman serisi: çerçevede time ve uv_index alanları var,
 *     il adı çerçevenin adında ya da uv alanının "city" etiketinde (label) yazıyor.
 *
 * UV alanı adıyla bulunamayan çerçeveler atlanır. Örneğin veri kaynağının günlük
 * çerçevesinde (uv_daily: time | city | plate | uv_max) "plate" sayısı UV sanılmasın diye.
 */
export function framesToRecords(frames: DataFrame[]): UvRecord[] {
  const out: UvRecord[] = [];
  for (const frame of frames) {
    const timeField = findField(frame, TIME_NAMES) ?? frame.fields.find((f) => f.type === FieldType.time);
    const uvField = findField(frame, UV_NAMES);
    if (!timeField || !uvField) {
      continue;
    }
    const cityField = findField(frame, CITY_NAMES);
    const plateField = findField(frame, PLATE_NAMES);
    const frameCity = uvField.labels?.city ?? uvField.labels?.il ?? frame.name;

    for (let i = 0; i < frame.length; i++) {
      const time = toMillis(timeField.values[i]);
      const rawUv = uvField.values[i];
      // null / boş değer "veri yok" demektir, 0 olarak sayılmamalı
      const uv = rawUv === null || rawUv === undefined || rawUv === '' ? NaN : Number(rawUv);
      if (!Number.isFinite(time) || !Number.isFinite(uv)) {
        continue;
      }
      const plateRaw = plateField ? Number(plateField.values[i]) : NaN;
      out.push({
        time,
        uv,
        plate: Number.isFinite(plateRaw) ? plateRaw : undefined,
        city: cityField ? String(cityField.values[i]) : frameCity,
      });
    }
  }
  return out;
}

/** Verideki tüm farklı zaman noktalarını sıralı döndürür. */
export function uniqueTimes(records: UvRecord[]): number[] {
  return Array.from(new Set(records.map((r) => r.time))).sort((a, b) => a - b);
}

/**
 * Haritanın ilk açıldığında göstereceği zamanı seçer.
 * Şu an verinin zaman aralığındaysa şimdiye en yakın saati,
 * değilse (örneğin örnek bir günün verisi) ortalama UV'nin en yüksek olduğu saati seçer.
 */
export function defaultTimeIndex(times: number[], records: UvRecord[], now: number): number {
  if (times.length === 0) {
    return 0;
  }
  if (now >= times[0] && now <= times[times.length - 1]) {
    let best = 0;
    times.forEach((t, i) => {
      if (Math.abs(t - now) < Math.abs(times[best] - now)) {
        best = i;
      }
    });
    return best;
  }
  const sums = new Map<number, { s: number; n: number }>();
  for (const r of records) {
    const e = sums.get(r.time) ?? { s: 0, n: 0 };
    e.s += r.uv;
    e.n += 1;
    sums.set(r.time, e);
  }
  let best = 0;
  let bestAvg = -Infinity;
  times.forEach((t, i) => {
    const e = sums.get(t);
    const avg = e ? e.s / e.n : -Infinity;
    if (avg > bestAvg) {
      bestAvg = avg;
      best = i;
    }
  });
  return best;
}

/**
 * Haritada veri yokken üst çubukta ne yazacağı: sorgu hata verdiyse hatanın kendisi (veri kaynağı bunu
 * Türkçe ve anlaşılır yazar, ör. "Open-Meteo'ya ulaşılamadı"), ilk yüklemede "Yükleniyor…", yoksa ne beklendiği.
 */
export function emptyStateMessage(state: string | undefined, errors: Array<{ message?: string }> | undefined): string {
  const err = errors?.find((e) => e.message)?.message;
  if (err) {
    return `Veri alınamadı: ${err}`;
  }
  if (state === 'Loading') {
    return 'Yükleniyor…';
  }
  return 'Veri yok: sorgu UV verisi döndürmedi (beklenen alanlar: time, city/plate, uv_index)';
}
