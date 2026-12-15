import { AssistantPlan } from '../shared/assistant';
import { CITIES, City } from '../shared/cities';
import { normText } from './text';

export type ParseFailure = 'no_city' | 'bad_hours' | 'bad_day';
export type ParseResult = { ok: true; plan: AssistantPlan } | { ok: false; reason: ParseFailure };

/** Turkish case suffixes that may follow a province name ("Antalyada", "Ankaraya", "Izmirden", ...), ASCII-normalised. */
export const CITY_SUFFIXES = new Set([
  '', 'a', 'e', 'ya', 'ye', 'yi', 'yu', 'da', 'de', 'ta', 'te', 'dan', 'den', 'tan', 'ten',
  'in', 'un', 'nin', 'nun', 'daki', 'deki', 'taki', 'teki', 'yla', 'yle', 'la', 'le',
  // "Antalya'dayım", "İzmir'deyiz", "Ankara'dasın"
  'dayim', 'deyim', 'dayiz', 'deyiz', 'dasin', 'desin', 'dasiniz', 'desiniz',
  // after a voiceless consonant: "Kars'tayım", "Bolu'dayım" -> also "tayim/teyim/..."
  'tayim', 'teyim', 'tayiz', 'teyiz', 'tasin', 'tesin', 'tasiniz', 'tesiniz',
]);

const NAMES = CITIES.map((c) => ({ city: c, key: normText(c.name) }));

export function findCity(norm: string): { city: City; multiple: boolean } | null {
  const tokens = norm.split(/[^a-z0-9]+/).filter(Boolean);
  const found: City[] = [];
  for (const token of tokens) {
    for (const { city, key } of NAMES) {
      if (token.startsWith(key) && CITY_SUFFIXES.has(token.slice(key.length)) && !found.includes(city)) {
        found.push(city);
      }
    }
  }
  return found.length ? { city: found[0], multiple: found.length > 1 } : null;
}

function findDay(norm: string): number | null {
  if (/yarindan sonra|obur gun/.test(norm)) {
    return 2;
  }
  if (/\byarin\b/.test(norm)) {
    return 1;
  }
  if (/\bbugun\b|\bbu aksam\b|\bbu sabah\b|\bsimdi\b/.test(norm)) {
    return 0;
  }
  return null;
}

/** Time references we cannot answer (forecast covers today, tomorrow and the day after tomorrow only). */
const UNSUPPORTED_DAY =
  /\bhaftaya\b|\bhafta\b|\b(pazartesi|sali|carsamba|persembe|cuma|cumartesi|pazar)\b|\b(\d+|bir|iki|uc|dort|bes|alti|yedi)\s+gun\s+sonra\b|\bay sonu\b|\bgelecek ay\b|\bseneye\b|\bonumuzdeki\b/;

const PARTS_OF_DAY: Array<[RegExp, [number, number]]> = [
  [/ogleden sonra/, [13, 17]],
  [/\bogle(n)?\b/, [11, 14]],
  [/\bsabah/, [6, 11]],
  [/\baksam/, [17, 20]],
  [/\bgece/, [21, 23]],
];

type Hours = { start: number; end: number } | 'bad' | null;

function findHours(norm: string): Hours {
  const range = norm.match(/(?<![\d:])(\d{1,2})(?::\d{2})?\s*(?:-|–|—|ile|ila)\s*(\d{1,2})(?::\d{2})?(?![\d])/);
  if (range) {
    const a = Number(range[1]);
    const b = Number(range[2]);
    if (a > 23 || b > 23) {
      return 'bad';
    }
    return { start: Math.min(a, b), end: Math.max(a, b) };
  }
  for (const [re, [start, end]] of PARTS_OF_DAY) {
    if (re.test(norm)) {
      return { start, end };
    }
  }
  const single = norm.match(/\bsaat\s*(\d{1,2})(?::\d{2})?\b/) ?? norm.match(/\b(\d{1,2})(?::00)?\s*(?:te|ta|de|da)\b/);
  if (single) {
    const h = Number(single[1]);
    return h > 23 ? 'bad' : { start: h, end: h };
  }
  return null;
}

/**
 * Understands the plan sentence deterministically (no LLM involved): which province, which day
 * (today / tomorrow / day after tomorrow) and which hours. The LLM is only used afterwards to word the answer.
 */
export function parsePlan(question: string): ParseResult {
  const norm = normText(question);
  const hit = findCity(norm);
  if (!hit) {
    return { ok: false, reason: 'no_city' };
  }
  const assumptions: string[] = [];
  if (hit.multiple) {
    assumptions.push(`Birden fazla il geçti, ilk bahsedilen (${hit.city.name}) kullanıldı.`);
  }
  const dayOffset = findDay(norm);
  if (dayOffset === null && UNSUPPORTED_DAY.test(norm)) {
    return { ok: false, reason: 'bad_day' };
  }
  if (dayOffset === null) {
    assumptions.push('Gün belirtilmedi: bugün varsayıldı.');
  }
  const hours = findHours(norm);
  if (hours === 'bad') {
    return { ok: false, reason: 'bad_hours' };
  }
  if (hours === null) {
    assumptions.push('Saat belirtilmedi: bütün gün değerlendirildi.');
  }
  return {
    ok: true,
    plan: {
      city: hit.city.name,
      plate: hit.city.plate,
      dayOffset: dayOffset ?? 0,
      startHour: hours?.start ?? 0,
      endHour: hours?.end ?? 23,
      assumptions,
    },
  };
}
