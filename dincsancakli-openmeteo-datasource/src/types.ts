import { DataSourceJsonData } from '@grafana/data';
import { DataQuery } from '@grafana/schema';

export type UvMode = 'hourly' | 'daily' | 'both';

export interface UvQuery extends DataQuery {
  /** Which frames to return (see shared/contract.ts). */
  mode?: UvMode;
  /** Number of forecast days starting today: 1 = today only, 2 = today + tomorrow. */
  forecastDays?: number;
  /** Comma separated plate codes or city names. Empty = all 81 provinces. */
  cities?: string;
}

export const MIN_FORECAST_DAYS = 1;
export const MAX_FORECAST_DAYS = 7;

export const DEFAULT_QUERY: Partial<UvQuery> = {
  mode: 'both',
  forecastDays: 2,
  cities: '',
};

/** Options configured for each data source instance. */
export interface UvDataSourceOptions extends DataSourceJsonData {
  /** In-memory cache lifetime for identical requests, in minutes. */
  cacheMinutes?: number;
  /** Base URL of an OpenAI-compatible API, e.g. https://api.groq.com/openai/v1 (empty = no LLM, template answers only). */
  aiBaseUrl?: string;
  /** Model name sent to the chat completions endpoint. */
  aiModel?: string;
}

/** Stored encrypted by Grafana; only the data source proxy can read it, never the browser. */
export interface UvSecureJsonData {
  aiApiKey?: string;
}

export const DEFAULT_CACHE_MINUTES = 15;

/** One location object of an Open-Meteo forecast response (fields we use). */
export interface OpenMeteoLocation {
  latitude: number;
  longitude: number;
  utc_offset_seconds?: number;
  hourly?: {
    time: string[];
    uv_index?: Array<number | null>;
    uv_index_clear_sky?: Array<number | null>;
  };
  daily?: {
    time: string[];
    uv_index_max?: Array<number | null>;
  };
}
