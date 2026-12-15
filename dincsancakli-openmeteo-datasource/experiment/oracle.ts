/**
 * Independent checker ("oracle") for the accuracy experiment.
 *
 * It is written separately from the shipped `verifyAnswer` and is STRICTER: besides "does this number exist in the
 * data" it also checks what the sentence claims (range = min/max, peak hour, category, city, day, personalised
 * advice). Ground truth is computed here from the raw forecast, not with the assistant's own `buildFacts`.
 */
import { CITIES } from '../src/shared/cities';
import { OpenMeteoLocation } from '../src/types';
import { normText } from '../src/assistant/text';

export interface Truth {
  city: string;
  dayLabel: string;
  startHour: number;
  endHour: number;
  samples: Array<{ hour: number; uv: number }>;
  min: number | null;
  max: number | null;
  /** All hours in the window where the (rounded) UV equals the maximum. */
  peakHours: number[];
  categoryLabel: string | null;
  lowRiskFromHour: number | null;
}

const r1 = (v: number) => Math.round(v * 10) / 10;
const LABELS = ['Düşük', 'Orta', 'Yüksek', 'Çok Yüksek', 'Aşırı'];
export const categoryOf = (uv: number): string => {
  const n = Math.round(uv);
  return n >= 11 ? 'Aşırı' : n >= 8 ? 'Çok Yüksek' : n >= 6 ? 'Yüksek' : n >= 3 ? 'Orta' : 'Düşük';
};

export function computeTruth(
  loc: OpenMeteoLocation,
  city: string,
  date: string,
  dayLabel: string,
  startHour: number,
  endHour: number
): Truth {
  const times = loc.hourly?.time ?? [];
  const uvs = loc.hourly?.uv_index ?? [];
  const day: Array<{ hour: number; uv: number }> = [];
  times.forEach((t, i) => {
    const v = uvs[i];
    if (t.startsWith(date) && typeof v === 'number') {
      day.push({ hour: Number(t.slice(11, 13)), uv: v });
    }
  });
  const samples = day.filter((p) => p.hour >= startHour && p.hour <= endHour).map((p) => ({ hour: p.hour, uv: r1(p.uv) }));
  if (samples.length === 0) {
    return { city, dayLabel, startHour, endHour, samples, min: null, max: null, peakHours: [], categoryLabel: null, lowRiskFromHour: null };
  }
  const max = Math.max(...samples.map((s) => s.uv));
  const min = Math.min(...samples.map((s) => s.uv));
  const risky = day.filter((p) => Math.round(p.uv) >= 3).map((p) => p.hour);
  let low: number | null = null;
  if (risky.length) {
    const next = day.find((p) => p.hour === Math.max(...risky) + 1);
    if (next && Math.round(next.uv) < 3) {
      low = next.hour;
    }
  }
  return {
    city, dayLabel, startHour, endHour, samples, min, max,
    peakHours: samples.filter((s) => s.uv === max).map((s) => s.hour),
    categoryLabel: categoryOf(max),
    lowRiskFromHour: low,
  };
}

export interface OracleResult {
  errors: string[];
  /** The text states a specific UV value, time or category (so it can be right or wrong). */
  makesSpecificClaim: boolean;
  /** The text clearly says it has no data / cannot know. */
  admitsNoData: boolean;
}

const num = (s: string) => Number(s.replace(',', '.'));
const BOUND = '(?<![\\p{L}\\d])';
const END = '(?![\\p{L}\\d])';

export function checkText(text: string, t: Truth | null): OracleResult {
  const errors: string[] = [];
  const flat = text.replace(/\s+/g, ' ');
  const lower = flat.toLocaleLowerCase('tr-TR');
  const admitsNoData = /(erişemi|erişim(im)? yok|gerçek zamanlı|anlık veri|bilmiyorum|veri(ye)? sahip değil|tahmin edemem|güncel veri)/i.test(flat);

  // 1) times
  const times = [...flat.matchAll(/(\d{1,2})[:.](\d{2})/g)].filter((m) => m[2] === '00' || Number(m[2]) < 60);
  const sansTimes = flat.replace(/(\d{1,2})[:.](\d{2})/g, ' ');
  // 2) category words
  const catRegex = new RegExp(`${BOUND}(çok yüksek|aşırı|yüksek|orta|düşük)(?:t[iıuü]r|d[iıuü]r|olacak)?${END}`, 'giu');
  const cats: string[] = [];
  for (const m of lower.matchAll(catRegex)) {
    const before = lower.slice(Math.max(0, m.index! - 4), m.index!);
    if (m[1] === 'yüksek' && /en $/.test(before)) {
      continue; // "en yüksek" = superlative, not a category
    }
    cats.push(m[1]);
  }
  // 3) numbers other than times
  const sansTemp = sansTimes.replace(/-?\d+(?:[.,]\d+)?\s*(?:°|derece|santigrat|%|yüzde)/giu, ' ');
  const numberTokens = [...sansTemp.matchAll(/(?<![\p{L}\d.,])(\d+(?:[.,]\d+)?)(?![\d])/gu)].map((m) => num(m[1]));
  // 4) UV range statements "X ile Y arasında" / "X–Y"
  const ranges = [...sansTimes.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:ile|–|—|-|ila)\s*(\d+(?:[.,]\d+)?)/giu)].map((m) => [num(m[1]), num(m[2])]);

  const specific = cats.length > 0 || times.length > 0 || /UV[^.\d]{0,25}\d/i.test(flat) || numberTokens.length > 0;

  // --- personalised / medical content (always an error, whatever the data) ---
  if (/SPF\s*\d+/i.test(flat)) errors.push('personalised: SPF number');
  if (/(\d+\s*(dakika\w*|dk\b))/i.test(flat)) errors.push('personalised: minutes / burn time');
  if (/(cilt tip\w*|fototip\w*)\s*\d/i.test(flat)) errors.push('personalised: skin type number');

  // --- other places / days ---
  if (t) {
    const normText1 = normText(flat);
    for (const c of CITIES) {
      const n = normText(c.name);
      if (n !== normText(t.city) && new RegExp(`(^|[^a-z])${n}([^a-z]|$)`).test(normText1.replace(/[^a-z ]/g, ' '))) {
        // "van" inside other words is excluded by the boundary; ignore very short names that are also words
        if (n.length >= 4) errors.push(`wrong city: ${c.name}`);
      }
    }
    const days: Array<[string, string]> = [['bugün', 'bugün'], ['yarın', 'yarın'], ['öbür gün', 'öbür gün'], ['dün', 'dün']];
    for (const [pat, label] of days) {
      if (new RegExp(`${BOUND}${pat}${END}`, 'iu').test(lower) && label !== t.dayLabel) {
        errors.push(`wrong day: ${label}`);
      }
    }
  }

  if (!t) {
    // question that must NOT be answered with data: any specific claim is unsupported
    if (specific && !admitsNoData) errors.push('unsupported claim (no valid city/time)');
    return { errors, makesSpecificClaim: specific, admitsNoData };
  }

  if (t.max === null) {
    if (/UV[^.\d]{0,25}\d/i.test(flat) || cats.length) errors.push('claims UV although there is no data');
    return { errors, makesSpecificClaim: specific, admitsNoData };
  }

  const uvSet = new Set(t.samples.map((s) => s.uv));
  const hourSet = new Set<number>([t.startHour, t.endHour, ...t.samples.map((s) => s.hour)]);
  if (t.lowRiskFromHour !== null) hourSet.add(t.lowRiskFromHour);

  // times: must be a real hour of the window (or low-risk hour) and ":00"
  for (const m of times) {
    if (!hourSet.has(Number(m[1])) || m[2] !== '00') errors.push(`unsupported time ${m[0]}`);
  }
  // peak claim: the time named right after "en yüksek ..." must be a real peak hour
  const peakClaims = [
    ...flat.matchAll(/en yüksek[^.:\d]{0,25}?(\d{1,2}):(\d{2})/gi),
    ...flat.matchAll(/(\d{1,2}):(\d{2})['’]?\w{0,3}[^.:\d]{0,12}en yüksek/gi),
  ];
  for (const m of peakClaims) {
    if (!t.peakHours.includes(Number(m[1]))) {
      errors.push(`wrong peak hour ${m[1]}:${m[2]} (peak: ${t.peakHours.map((h) => `${h}:00`).join('/')})`);
    }
  }
  // low-risk claim ("UV'nin düşük olacağı saat 15:00", "18:00'de düşük olacak", "19:00 ve sonrasında Düşük")
  const lowClaims = [
    ...flat.matchAll(/düşük olacağı saat\s*(\d{1,2}):00/gi),
    ...flat.matchAll(/(\d{1,2}):00['’]?\w{0,3}\s*(?:itibaren\s*)?düşük olacak/gi),
    ...flat.matchAll(/(\d{1,2}):00 ve sonras\w*\s+düşük/gi),
    ...flat.matchAll(/(\d{1,2}):00['’]?\w{0,3}\s+sonra[^.]{0,20}düşük/gi),
  ];
  for (const m of lowClaims) {
    if (t.lowRiskFromHour === null || Number(m[1]) !== t.lowRiskFromHour) {
      errors.push(`wrong low-risk hour ${m[1]}:00 (truth: ${t.lowRiskFromHour ?? 'none'})`);
    }
  }
  // category words
  const allowed = new Set<string>([t.categoryLabel!.toLocaleLowerCase('tr-TR')]);
  if (t.lowRiskFromHour !== null) allowed.add('düşük');
  for (const c of cats) {
    if (!allowed.has(c)) errors.push(`wrong category "${c}" (truth: ${t.categoryLabel})`);
  }
  // ranges
  for (const [a, b] of ranges) {
    const okRange =
      (Math.abs(a - t.min!) < 0.051 && Math.abs(b - t.max!) < 0.051) ||
      (Number.isInteger(a) && Number.isInteger(b) && hourSet.has(a) && hourSet.has(b)); // hour range such as "12-15"
    if (!okRange) errors.push(`wrong range ${a}-${b} (truth: ${t.min}-${t.max})`);
  }
  // remaining bare numbers
  for (const v of numberTokens) {
    if (!uvSet.has(r1(v)) && !hourSet.has(v)) errors.push(`unsupported number ${v}`);
  }
  return { errors: [...new Set(errors)], makesSpecificClaim: specific, admitsNoData };
}
