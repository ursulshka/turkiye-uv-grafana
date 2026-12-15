/**
 * Contract between the data source (Person 1: parses the question, fetches the data, calls the LLM
 * through the secure proxy route, verifies the answer) and the panel UI (Person 2: input box + answer card).
 *
 * Usage from a panel:
 *   const ds = await getDataSourceSrv().get('turkiye-uv');
 *   if (isAssistantApi(ds)) { const res = await ds.askAssistant('Yarın 12-15 arası Antalya\'da olacağım'); }
 */
export type AssistantStatus = 'ok' | 'no_data' | 'not_understood' | 'error';

/** Where the final text came from. `template` = deterministic text built from the data (always safe). */
export type AssistantSource = 'llm' | 'template';

/** A named place inside the province (Taksim, Uludağ, Ölüdeniz...). The province's UV forecast is used for it. */
export interface PlanPlace {
  name: string;
  kind: 'semt' | 'sahil' | 'doga' | 'turistik' | 'kayak' | 'yayla' | 'dag';
  /** metres, only for ski resorts, plateaus and mountains */
  elevation?: number;
}

export interface AssistantPlan {
  city: string;
  plate: number;
  /** Set when the question named a place instead of (or before) a province. */
  place?: PlanPlace;
  /** 0 = today, 1 = tomorrow, 2 = day after tomorrow (Europe/Istanbul) */
  dayOffset: number;
  startHour: number;
  endHour: number;
  /** Things the parser had to guess (e.g. "gün belirtilmedi: bugün varsayıldı"). */
  assumptions: string[];
}

export interface AssistantResponse {
  question: string;
  status: AssistantStatus;
  /** Text to show to the user. Always ends with the medical disclaimer when status is ok / no_data. */
  answer: string;
  source: AssistantSource;
  plan?: AssistantPlan;
  /** Numbers in the LLM text that could not be found in the data (non-empty => template was used instead). */
  flagged: string[];
  /** Raw LLM text, kept for the hallucination experiment (only when an LLM was called). */
  llmRaw?: string;
  /** Why the LLM was not used / failed (readable message). */
  llmNote?: string;
}

export interface AssistantApi {
  askAssistant(question: string): Promise<AssistantResponse>;
}

export function isAssistantApi(ds: unknown): ds is AssistantApi {
  return typeof (ds as AssistantApi | null)?.askAssistant === 'function';
}

export const ASSISTANT_EXAMPLES = [
  "Yarın 12-15 arası Antalya'da olacağım",
  "Bugün İstanbul'da öğleden sonra dışarı çıkacağım",
  "Yarın Uludağ'da kayak yapacağım",
];
