/**
 * AI asistanı: panel tarafı.
 *
 * Asıl iş veri kaynağı eklentisinde (Zeliha Ece Sancaklı) yapılır: cümleyi çözer, Open-Meteo verisini çeker,
 * gerekirse yapay zekâya (LLM) metni yazdırır ve yazdığı her sayıyı veriyle karşılaştırır.
 * Panel yalnızca soruyu gönderir ve cevabı gösterir. API anahtarı panele hiç gelmez.
 *
 * Aşağıdaki tipler, veri kaynağındaki `src/shared/assistant.ts` sözleşmesinin kopyasıdır.
 * İki eklenti ayrı paketler olduğu için tipler burada tekrar tanımlandı; biri değişirse diğeri de güncellenmeli.
 */

export type AssistantStatus = 'ok' | 'no_data' | 'not_understood' | 'error';
export type AssistantSource = 'llm' | 'template';

/** Soruda il yerine bir yer geçtiyse (Taksim, Uludağ, Ölüdeniz...). O ilin UV tahmini kullanılır. */
export interface PlanPlace {
  name: string;
  kind: 'semt' | 'sahil' | 'doga' | 'turistik' | 'kayak' | 'yayla' | 'dag';
  /** metre (kayak merkezi, yayla, dağ) */
  elevation?: number;
}

export interface AssistantPlan {
  city: string;
  plate: number;
  place?: PlanPlace;
  /** 0 = bugün, 1 = yarın, 2 = öbür gün (Europe/Istanbul) */
  dayOffset: number;
  startHour: number;
  endHour: number;
  /** Ayrıştırıcının tahmin etmek zorunda kaldığı şeyler (ör. "gün belirtilmedi: bugün varsayıldı") */
  assumptions: string[];
}

export interface AssistantResponse {
  question: string;
  status: AssistantStatus;
  answer: string;
  source: AssistantSource;
  plan?: AssistantPlan;
  flagged: string[];
  llmRaw?: string;
  llmNote?: string;
}

export interface AssistantApi {
  askAssistant(question: string): Promise<AssistantResponse>;
}

export function isAssistantApi(ds: unknown): ds is AssistantApi {
  return typeof (ds as AssistantApi | null)?.askAssistant === 'function';
}

/** Veri kaynağının hazır panodaki kimliği (uid). Panelin sorgusunda başka bir kaynak yoksa bu kullanılır. */
export const DEFAULT_ASSISTANT_UID = 'turkiye-uv';

export const ASSISTANT_EXAMPLES = [
  "Yarın 12-15 arası Antalya'da olacağım",
  "Bugün İstanbul'da öğleden sonra dışarı çıkacağım",
  "Yarın Uludağ'da kayak yapacağım",
];

const HOUR = 3600_000;
const DAY = 24 * HOUR;
/** Europe/Istanbul 2016'dan beri yaz saati uygulamadan sürekli UTC+3. */
const ISTANBUL_OFFSET = 3 * HOUR;

/** İstanbul saatine göre "bugün"ün başlangıcı (gece yarısı), epoch milisaniye. */
export function istanbulDayStart(now: number): number {
  return Math.floor((now + ISTANBUL_OFFSET) / DAY) * DAY - ISTANBUL_OFFSET;
}

/** Plandaki gün ve başlangıç saatinin epoch milisaniye karşılığı (haritayı o saate götürmek için). */
export function planStartTime(plan: AssistantPlan, now: number): number {
  return istanbulDayStart(now) + plan.dayOffset * DAY + plan.startHour * HOUR;
}

export function dayLabel(dayOffset: number): string {
  return ['bugün', 'yarın', 'öbür gün'][dayOffset] ?? `${dayOffset} gün sonra`;
}

const hh = (h: number) => `${String(h).padStart(2, '0')}:00`;

/** Kartın başlığı: "Antalya · yarın · 12:00–15:00" */
export function planSummary(plan: AssistantPlan): string {
  const hours = plan.startHour === 0 && plan.endHour === 23 ? 'gün boyu' : `${hh(plan.startHour)}–${hh(plan.endHour)}`;
  const where = plan.place ? `${plan.place.name} (${plan.city})` : plan.city;
  return `${where} · ${dayLabel(plan.dayOffset)} · ${hours}`;
}
