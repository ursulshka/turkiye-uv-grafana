import { MEDICAL_DISCLAIMER } from '../shared/uv';
import { Facts } from './facts';
import { CITIES } from '../shared/cities';
import { CITY_SUFFIXES } from './parsePlan';
import { CITY_ELEVATION } from '../shared/cityElevations';
import { fmtUv, hh, normText } from './text';

export const NOT_UNDERSTOOD_TEXT =
  'Hangi ilde olacağınızı anlayamadım. Örneğin şöyle yazın: "Yarın 12-15 arası Antalya\'da olacağım".';
export const BAD_DAY_TEXT =
  'Şimdilik yalnızca bugün, yarın ve öbür gün için UV tahmini verebiliyorum. Örnek: "Yarın 12-15 arası Antalya\'da olacağım".';
export const BAD_HOURS_TEXT = 'Saat aralığını anlayamadım (0-23 arası saatler yazın). Örnek: "Bugün 12-15 arası İzmir".';

function windowText(f: Facts): string {
  return f.startHour === 0 && f.endHour === 23 ? 'gün boyu' : `${hh(f.startHour)}–${hh(f.endHour)} arası`;
}

export function parseFailureText(reason: 'no_city' | 'bad_hours' | 'bad_day'): string {
  return reason === 'bad_hours' ? BAD_HOURS_TEXT : reason === 'bad_day' ? BAD_DAY_TEXT : NOT_UNDERSTOOD_TEXT;
}

const fmtM = (m: number) => m.toLocaleString('tr-TR');

/**
 * Deterministic extra sentence for a named place. Written by code from WHO's general statements, never by the LLM,
 * and appended after the verified text (so the verifier does not need to know these numbers):
 *  - ski resorts, plateaus, mountains: altitude raises UV by ~10-12 % per 1000 m above the province centre
 *  - ski resorts: snow can reflect up to 80 % of UV
 *  - beaches: sand (~15 %) and sea foam (~25 %) reflect UV
 */
export function placeNote(f: Facts): string {
  const p = f.place;
  if (!p) {
    return '';
  }
  const parts: string[] = [];
  const cityElev = CITY_ELEVATION[f.plate];
  if (p.elevation !== undefined && cityElev !== undefined && p.elevation - cityElev >= 300) {
    const dz = p.elevation - cityElev;
    const lo = Math.round((10 * dz) / 1000);
    const hi = Math.round((12 * dz) / 1000);
    parts.push(
      `${p.name} yaklaşık ${fmtM(p.elevation)} m yükseklikte, ${f.city} il merkezinden ~${fmtM(dz)} m yukarıda. ` +
        `DSÖ'ye göre UV, rakım her 1000 m arttığında ~%10–12 artar; orada UV, il merkezi tahmininden yaklaşık %${lo}–${hi} daha yüksek olabilir.`
    );
  }
  if (p.kind === 'kayak') {
    parts.push("Kar, UV'nin %80'e kadarını yansıtabilir.");
  }
  if (p.kind === 'sahil') {
    parts.push("Kum ve deniz yüzeyi UV'yi yansıtır (DSÖ: kuru kum ~%15, deniz köpüğü ~%25).");
  }
  return parts.length ? parts.join(' ') + ' ' : '';
}

/** "Taksim (İstanbul)" when the question named a place, otherwise the province. */
function where(f: Facts): string {
  return f.place ? `${f.place.name} (${f.city})` : f.city;
}

/** Final text from a verified LLM answer: the place note and the medical disclaimer are always added by code. */
export function finalLlmAnswer(raw: string, f: Facts): string {
  return `${cleanLlmText(raw)} ${placeNote(f)}${MEDICAL_DISCLAIMER}`;
}

/** Deterministic answer built only from the data. Used when there is no LLM, or the LLM text failed verification. */
export function templateAnswer(f: Facts): string {
  if (f.noData || f.category === null || f.maxUv === null || f.minUv === null) {
    return `${where(f)} için ${f.dayLabel} ${windowText(f)} UV verisi yok (veri bulunamadı). ${MEDICAL_DISCLAIMER}`;
  }
  const range = f.minUv === f.maxUv ? fmtUv(f.maxUv) : `${fmtUv(f.minUv)}–${fmtUv(f.maxUv)}`;
  const low =
    f.lowRiskFromHour !== null && f.category.id !== 'low'
      ? ` Gün içinde UV, saat ${hh(f.lowRiskFromHour)} ve sonrasında Düşük kategoriye iniyor.`
      : '';
  return (
    `${where(f)}, ${f.dayLabel} ${windowText(f)} UV ${range} (${f.category.label}). ` +
    `DSÖ genel önerisi: ${f.category.advice}${low} ${placeNote(f)}${MEDICAL_DISCLAIMER}`
  );
}

/** What the LLM is allowed to see: the verified facts, nothing else. */
export function llmFacts(f: Facts) {
  return {
    il: f.city,
    // only the name: the place's altitude / reflection note is added by code after verification
    yer: f.place?.name ?? null,
    gun: f.dayLabel,
    saat_araligi: `${hh(f.startHour)}-${hh(f.endHour)}`,
    uv_min: f.minUv,
    uv_max: f.maxUv,
    en_yuksek_saat: f.peakHour === null ? null : hh(f.peakHour),
    kategori: f.category?.label ?? null,
    dso_genel_oneri: f.category?.advice ?? null,
    uv_dusuk_olacagi_saat: f.lowRiskFromHour === null ? null : hh(f.lowRiskFromHour),
  };
}

export const SYSTEM_PROMPT =
  'Sen "Türkiye UV Asistanı"sın. Yalnızca verilen FACTS içindeki bilgileri kullan. ' +
  "FACTS'te olmayan hiçbir sayı, saat veya il yazma. Tıbbi tavsiye verme; cilt tipi, yanma süresi ya da kişisel doz hesabı yapma. " +
  'Sayıları FACTS\'te yazdığı gibi aynen kopyala. Türkçe, en fazla 3 kısa cümle yaz.';

export function buildMessages(question: string, f: Facts) {
  return [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: `Soru: ${question}\nFACTS: ${JSON.stringify(llmFacts(f))}` },
  ];
}

export interface Verification {
  ok: boolean;
  /** Numbers / times of the text that do not match the data. */
  unverified: string[];
}

const num = (s: string) => Number(s.replace(',', '.'));
const r1 = (v: number) => Math.round(v * 10) / 10;

/**
 * Number check only (the first version of the verifier, kept as the baseline of the accuracy experiment).
 * Every number the LLM wrote must exist in the facts.
 *  - "HH:MM" times must be an hour of the window / peak / low-risk hour, minutes must be 00
 *  - numbers after "UV" must be one of the UV values of the window
 *  - other bare numbers must be a UV value or one of those hours (lenient, documented limitation)
 */
export function verifyNumbers(text: string, f: Facts): Verification {
  const uvSet = new Set<number>(f.samples.map((s) => s.uv));
  if (f.minUv !== null) {
    uvSet.add(f.minUv);
  }
  if (f.maxUv !== null) {
    uvSet.add(f.maxUv);
  }
  const hourSet = new Set<number>([f.startHour, f.endHour, ...f.samples.map((s) => s.hour)]);
  if (f.peakHour !== null) {
    hourSet.add(f.peakHour);
  }
  if (f.lowRiskFromHour !== null) {
    hourSet.add(f.lowRiskFromHour);
  }
  const bad: string[] = [];
  let rest = text;

  rest = rest.replace(/(\d{1,2}):(\d{2})/g, (m, h: string, min: string) => {
    if (!hourSet.has(Number(h)) || min !== '00') {
      bad.push(m);
    }
    return ' ';
  });
  rest = rest.replace(
    /UV(?:\s*index(?:i)?)?\s*(\d+(?:[.,]\d+)?)(?:\s*[–—-]\s*(\d+(?:[.,]\d+)?))?/gi,
    (m, a: string, b?: string) => {
      for (const part of [a, b]) {
        if (part !== undefined && !uvSet.has(r1(num(part)))) {
          bad.push(part);
        }
      }
      return ' ';
    }
  );
  for (const m of rest.matchAll(/\d+(?:[.,]\d+)?/g)) {
    const v = num(m[0]);
    if (!uvSet.has(r1(v)) && !hourSet.has(v)) {
      bad.push(m[0]);
    }
  }
  return { ok: bad.length === 0, unverified: bad };
}

const CATEGORY_RE = /(?<![\p{L}\d])(çok yüksek|aşırı|yüksek|orta|düşük)(?:t[iıuü]r|d[iıuü]r|olacak)?(?![\p{L}\d])/giu;
const DAY_RE = /(?<![\p{L}\d])(bugün|yarın|öbür gün|dün)(?![\p{L}\d])/giu;

/**
 * Full verifier (what the assistant uses). Besides the number check it also checks what the sentences CLAIM:
 *  - "en yüksek ... HH:00" must be a real peak hour, "düşük olacağı saat HH:00" the real low-risk hour
 *  - a UV range "X ile Y" / "X-Y" after the word UV must be exactly the window's min and max
 *  - category words must be the data's category (or "Düşük" when the data says UV falls to Low later)
 *  - no other province, no other day than the planned one
 *  - no personalised numbers (SPF value, minutes to burn, skin type number)
 * Pattern based, so it is a heuristic: it does not understand arbitrary sentences (see README, "Sınırlamalar").
 */
export function verifyAnswer(text: string, f: Facts): Verification {
  const base = verifyNumbers(text, f);
  const issues = [...base.unverified];
  const flat = text.replace(/\s+/g, ' ');
  const lower = flat.toLocaleLowerCase('tr-TR');
  const push = (s: string) => {
    if (!issues.includes(s)) {
      issues.push(s);
    }
  };

  if (f.maxUv !== null && f.minUv !== null && f.category) {
    // peak hour
    const peakHours = f.samples.filter((s) => s.uv === f.maxUv).map((s) => s.hour);
    const peakClaims = [
      ...flat.matchAll(/en yüksek[^.:\d]{0,25}?(\d{1,2}):(\d{2})/gi),
      ...flat.matchAll(/(\d{1,2}):(\d{2})['’]?\w{0,3}[^.:\d]{0,12}en yüksek/gi),
    ];
    for (const m of peakClaims) {
      if (!peakHours.includes(Number(m[1]))) {
        push(`en yüksek saat ${m[1]}:${m[2]}`);
      }
    }
    // low-risk hour
    const lowClaims = [
      ...flat.matchAll(/düşük olacağı saat\s*(\d{1,2}):00/gi),
      ...flat.matchAll(/(\d{1,2}):00['’]?\w{0,3}\s*(?:itibaren\s*)?düşük olacak/gi),
      ...flat.matchAll(/(\d{1,2}):00 ve sonras\w*\s+düşük/gi),
      ...flat.matchAll(/(\d{1,2}):00['’]?\w{0,3}\s+sonra[^.]{0,20}düşük/gi),
    ];
    for (const m of lowClaims) {
      if (f.lowRiskFromHour === null || Number(m[1]) !== f.lowRiskFromHour) {
        push(`düşük UV saati ${m[1]}:00`);
      }
    }
    // UV range after the word UV
    const noTimes = flat.replace(/\d{1,2}:\d{2}/g, ' ');
    for (const m of noTimes.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:ile|–|—|-|ila)\s*(\d+(?:[.,]\d+)?)/giu)) {
      const before = noTimes.slice(Math.max(0, m.index! - 30), m.index!);
      if (/UV/i.test(before) && !/saat/i.test(before.slice(before.search(/UV/i)))) {
        const a = r1(num(m[1]));
        const b = r1(num(m[2]));
        if (!(Math.abs(a - f.minUv) < 0.051 && Math.abs(b - f.maxUv) < 0.051)) {
          push(`UV aralığı ${m[1]}–${m[2]}`);
        }
      }
    }
    // category words
    const allowed = new Set<string>([f.category.label.toLocaleLowerCase('tr-TR')]);
    if (f.lowRiskFromHour !== null) {
      allowed.add('düşük');
    }
    for (const m of lower.matchAll(CATEGORY_RE)) {
      const before = lower.slice(Math.max(0, m.index! - 4), m.index!);
      if (m[1] === 'yüksek' && /en $/.test(before)) {
        continue; // "en yüksek" is a superlative, not a category
      }
      if (!allowed.has(m[1])) {
        push(`kategori "${m[1]}"`);
      }
    }
  }

  // other province
  const tokens = normText(flat).split(/[^a-z0-9]+/).filter(Boolean);
  for (const c of CITIES) {
    const key = normText(c.name);
    if (c.plate !== f.plate && key.length >= 3 && tokens.some((t) => t.startsWith(key) && CITY_SUFFIXES.has(t.slice(key.length)))) {
      push(`il ${c.name}`);
    }
  }
  // other day
  for (const m of lower.matchAll(DAY_RE)) {
    if (m[1] !== f.dayLabel) {
      push(`gün "${m[1]}"`);
    }
  }
  // personalised numbers
  if (/SPF\s*\d+/i.test(flat)) {
    push('SPF değeri');
  }
  if (/\d+\s*(dakika\w*|dk\b)/i.test(flat)) {
    push('dakika / yanma süresi');
  }
  if (/(cilt tip\w*|fototip\w*)\s*\d/i.test(flat)) {
    push('cilt tipi');
  }
  return { ok: issues.length === 0, unverified: issues };
}

/** Trim and keep the LLM text short; the deterministic disclaimer is appended by the caller. */
export function cleanLlmText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}
