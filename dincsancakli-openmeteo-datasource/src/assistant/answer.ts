import { MEDICAL_DISCLAIMER } from '../shared/uv';
import { Facts } from './facts';
import { fmtUv, hh } from './text';

export const NOT_UNDERSTOOD_TEXT =
  'Hangi ilde olacağınızı anlayamadım. Örneğin şöyle yazın: "Yarın 12-15 arası Antalya\'da olacağım".';
export const BAD_HOURS_TEXT = 'Saat aralığını anlayamadım (0-23 arası saatler yazın). Örnek: "Bugün 12-15 arası İzmir".';

function windowText(f: Facts): string {
  return f.startHour === 0 && f.endHour === 23 ? 'gün boyu' : `${hh(f.startHour)}–${hh(f.endHour)} arası`;
}

/** Deterministic answer built only from the data. Used when there is no LLM, or the LLM text failed verification. */
export function templateAnswer(f: Facts): string {
  if (f.noData || f.category === null || f.maxUv === null || f.minUv === null) {
    return `${f.city} için ${f.dayLabel} ${windowText(f)} UV verisi yok (veri bulunamadı). ${MEDICAL_DISCLAIMER}`;
  }
  const range = f.minUv === f.maxUv ? fmtUv(f.maxUv) : `${fmtUv(f.minUv)}–${fmtUv(f.maxUv)}`;
  const low =
    f.lowRiskFromHour !== null && f.category.id !== 'low'
      ? ` Gün içinde UV, saat ${hh(f.lowRiskFromHour)} ve sonrasında Düşük kategoriye iniyor.`
      : '';
  return (
    `${f.city}, ${f.dayLabel} ${windowText(f)} UV ${range} (${f.category.label}). ` +
    `DSÖ genel önerisi: ${f.category.advice}${low} ${MEDICAL_DISCLAIMER}`
  );
}

/** What the LLM is allowed to see: the verified facts, nothing else. */
export function llmFacts(f: Facts) {
  return {
    il: f.city,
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
 * Hallucination check: every number the LLM wrote must exist in the facts.
 *  - "HH:MM" times must be an hour of the window / peak / low-risk hour, minutes must be 00
 *  - numbers after "UV" must be one of the UV values of the window
 *  - other bare numbers must be a UV value or one of those hours (lenient, documented limitation)
 */
export function verifyAnswer(text: string, f: Facts): Verification {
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

/** Trim and keep the LLM text short; the deterministic disclaimer is appended by the caller. */
export function cleanLlmText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}
