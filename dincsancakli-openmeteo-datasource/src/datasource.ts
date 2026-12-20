import { getBackendSrv, getTemplateSrv } from '@grafana/runtime';
import {
  CoreApp,
  DataQueryRequest,
  DataQueryResponse,
  DataSourceApi,
  DataSourceInstanceSettings,
  MetricFindValue,
  ScopedVars,
  TestDataSourceResponse,
} from '@grafana/data';
import { lastValueFrom } from 'rxjs';

import { CITIES, resolveCities } from './shared/cities';
import { UvDataSourceOptions, UvQuery, DEFAULT_CACHE_MINUTES, DEFAULT_QUERY, OpenMeteoLocation } from './types';
import {
  MAX_LOCATIONS_PER_REQUEST,
  UvDataError,
  buildForecastPath,
  chunk,
  clampForecastDays,
  describeError,
  describeLlmError,
} from './openmeteo';
import { buildFrames, mergeFrames, normalizeLocations } from './transform';
import { AssistantApi, AssistantResponse } from './shared/assistant';
import { UvVariableSupport } from './variables';
import { parsePlan } from './assistant/parsePlan';
import { buildFacts, hourPoints } from './assistant/facts';
import { parseFailureText, buildMessages, finalLlmAnswer, templateAnswer, verifyAnswer } from './assistant/answer';

interface CacheEntry {
  at: number;
  promise: Promise<OpenMeteoLocation[]>;
}

/** Reasoning models spend hidden tokens before the visible answer; 1500 gave empty answers in about half of our experiment calls. */
export const LLM_MAX_TOKENS = 4000;

export class DataSource extends DataSourceApi<UvQuery, UvDataSourceOptions> implements AssistantApi {
  private readonly baseUrl: string;
  private readonly cacheMs: number;
  private readonly aiConfigured: boolean;
  private readonly aiModel: string;
  private readonly cache = new Map<string, CacheEntry>();
  /** Overridable in tests. */
  protected now: () => number = () => Date.now();

  constructor(instanceSettings: DataSourceInstanceSettings<UvDataSourceOptions>) {
    super(instanceSettings);
    this.baseUrl = instanceSettings.url ?? '';
    const minutes = instanceSettings.jsonData?.cacheMinutes;
    this.cacheMs = (Number.isFinite(minutes) ? Number(minutes) : DEFAULT_CACHE_MINUTES) * 60_000;
    this.aiModel = instanceSettings.jsonData?.aiModel ?? '';
    this.aiConfigured = Boolean(instanceSettings.jsonData?.aiBaseUrl && this.aiModel);
    this.variables = new UvVariableSupport(this);
  }

  getDefaultQuery(_: CoreApp): Partial<UvQuery> {
    return DEFAULT_QUERY;
  }

  filterQuery(query: UvQuery): boolean {
    return !query.hide;
  }

  async query(options: DataQueryRequest<UvQuery>): Promise<DataQueryResponse> {
    const data = [];
    for (const target of options.targets.filter((t) => this.filterQuery(t))) {
      try {
        data.push(...(await this.runTarget(this.applyTemplateVariables(target, options.scopedVars))));
      } catch (err) {
        // Surface a readable message in the panel's error indicator instead of a raw HTTP error.
        throw new UvDataError(describeError(err));
      }
    }
    return { data };
  }

  /**
   * Dashboard variables: the "Şehirler" field may contain $city / ${city} (single or multi-value; several values
   * are joined with commas, which is exactly what the field already accepts).
   */
  applyTemplateVariables(query: UvQuery, scopedVars?: ScopedVars): UvQuery {
    return { ...query, cities: this.interpolate(query.cities, scopedVars) };
  }

  protected interpolate(text: string | undefined, scopedVars?: ScopedVars): string | undefined {
    if (!text || !/[$[]/.test(text)) {
      return text;
    }
    const srv = getTemplateSrv();
    return srv ? srv.replace(text, scopedVars, 'csv') : text;
  }

  /**
   * Values for dashboard "Query" variables. Query text "cities" (or empty) returns the 81 provinces:
   * the label is the name, the value is the plate code, so "$city" can be used in the "Şehirler" field.
   */
  async metricFindQuery(query: string | { query?: string } | undefined): Promise<MetricFindValue[]> {
    const text = (typeof query === 'string' ? query : (query?.query ?? '')).trim().toLocaleLowerCase('tr-TR');
    if (text !== '' && text !== 'cities' && text !== 'iller') {
      throw new UvDataError('Desteklenen değişken sorgusu: "cities" (81 il).');
    }
    return CITIES.map((c) => ({ text: c.name, value: String(c.plate) }));
  }

  private async runTarget(target: UvQuery) {
    const mode = target.mode ?? 'both';
    const days = clampForecastDays(target.forecastDays ?? DEFAULT_QUERY.forecastDays);
    const { cities, unknown } = resolveCities(target.cities);
    if (unknown.length > 0) {
      throw new UvDataError(`Tanınmayan şehir/plaka: ${unknown.join(', ')}`);
    }
    const parts = [];
    for (const group of chunk(cities, MAX_LOCATIONS_PER_REQUEST)) {
      const locations = await this.fetchLocations(buildForecastPath(group, days, mode));
      parts.push(buildFrames(group, locations, mode, target.refId));
    }
    return mergeFrames(parts);
  }

  /** Identical requests within the cache lifetime share one HTTP call (also while in flight). */
  private fetchLocations(path: string): Promise<OpenMeteoLocation[]> {
    const hit = this.cache.get(path);
    if (hit && this.now() - hit.at < this.cacheMs) {
      return hit.promise;
    }
    const promise = this.get(path).then(normalizeLocations);
    this.cache.set(path, { at: this.now(), promise });
    promise.catch(() => this.cache.delete(path));
    return promise;
  }

  protected async get(path: string): Promise<unknown> {
    const response = await lastValueFrom(
      getBackendSrv().fetch<unknown>({ url: `${this.baseUrl}${path}`, method: 'GET', showErrorAlert: false })
    );
    return response.data;
  }

  /**
   * "Plan sentence" assistant. The numbers always come from the Open-Meteo data (never from the LLM):
   * 1. parse city / day / hours deterministically, 2. fetch + build verified facts,
   * 3. if an LLM is configured let it word the answer, 4. verify every number it wrote against the facts,
   *    and fall back to the deterministic template when anything does not match or the call fails.
   */
  async askAssistant(question: string): Promise<AssistantResponse> {
    const base = { question, flagged: [] as string[], source: 'template' as const };
    const parsed = parsePlan(question);
    if (!parsed.ok) {
      return {
        ...base,
        status: 'not_understood',
        answer: parseFailureText(parsed.reason),
      };
    }
    const { plan } = parsed;
    const city = CITIES.find((c) => c.plate === plan.plate)!;

    let locations: OpenMeteoLocation[];
    try {
      locations = await this.fetchLocations(buildForecastPath([city], plan.dayOffset + 1, 'hourly'));
    } catch (err) {
      return { ...base, status: 'error', plan, answer: describeError(err) };
    }
    const facts = buildFacts(plan, hourPoints(locations[0]), this.now());
    const template = templateAnswer(facts);
    if (facts.noData) {
      return { ...base, status: 'no_data', plan, answer: template };
    }
    if (!this.aiConfigured) {
      return {
        ...base,
        status: 'ok',
        plan,
        answer: template,
        llmNote: 'LLM ayarlı değil; veriden üretilen metin gösterildi.',
      };
    }
    try {
      const raw = await this.callLlm(buildMessages(question, facts));
      const check = verifyAnswer(raw, facts);
      if (check.ok) {
        return {
          ...base,
          source: 'llm',
          status: 'ok',
          plan,
          llmRaw: raw,
          answer: finalLlmAnswer(raw, facts),
        };
      }
      return {
        ...base,
        status: 'ok',
        plan,
        answer: template,
        flagged: check.unverified,
        llmRaw: raw,
        llmNote: 'LLM metnindeki bazı sayılar veriyle eşleşmedi; güvenli metin gösterildi.',
      };
    } catch (err) {
      return {
        ...base,
        status: 'ok',
        plan,
        answer: template,
        llmNote: `LLM çağrısı başarısız: ${describeLlmError(err)}`,
      };
    }
  }

  /** OpenAI-compatible chat completion through the data source proxy route "ai" (API key stays server side). */
  protected async callLlm(messages: Array<{ role: string; content: string }>): Promise<string> {
    const response = await lastValueFrom(
      getBackendSrv().fetch<{ choices?: Array<{ message?: { content?: string } }> }>({
        url: `${this.baseUrl}/ai/chat/completions`,
        method: 'POST',
        data: { model: this.aiModel, messages, temperature: 0, max_tokens: LLM_MAX_TOKENS },
        showErrorAlert: false,
      })
    );
    const text = response.data?.choices?.[0]?.message?.content;
    if (typeof text !== 'string' || text.trim() === '') {
      throw new UvDataError('LLM boş yanıt döndürdü.');
    }
    return text;
  }

  async testDatasource(): Promise<TestDataSourceResponse> {
    try {
      const istanbul = CITIES.filter((c) => c.plate === 34);
      const locations = await this.get(buildForecastPath(istanbul, 1, 'hourly')).then(normalizeLocations);
      const hours = locations[0]?.hourly?.time?.length ?? 0;
      if (hours === 0) {
        return { status: 'error', message: 'Open-Meteo yanıt verdi ama saatlik UV verisi boş geldi.' };
      }
      return {
        status: 'success',
        message: `Open-Meteo bağlantısı çalışıyor (İstanbul için ${hours} saatlik UV verisi alındı).`,
      };
    } catch (err) {
      return { status: 'error', message: describeError(err) };
    }
  }
}
