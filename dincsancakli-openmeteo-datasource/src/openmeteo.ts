import { City } from './shared/cities';
import { TIMEZONE } from './shared/contract';
import { MAX_FORECAST_DAYS, MIN_FORECAST_DAYS, UvMode } from './types';

/** Open-Meteo accepts many coordinates per call; we stay far below any sensible URL limit. */
export const MAX_LOCATIONS_PER_REQUEST = 100;

export function clampForecastDays(days: number | undefined): number {
  const n = Math.round(Number(days));
  if (!Number.isFinite(n)) {
    return 2;
  }
  return Math.min(MAX_FORECAST_DAYS, Math.max(MIN_FORECAST_DAYS, n));
}

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

/**
 * Builds the path (relative to the data source proxy URL) of a forecast request.
 * The `openmeteo` route is declared in plugin.json and proxied by Grafana, so the browser
 * never talks to api.open-meteo.com directly (no CORS problem).
 */
export function buildForecastPath(cities: City[], forecastDays: number, mode: UvMode): string {
  if (cities.length === 0) {
    throw new Error('En az bir şehir gerekli.');
  }
  const params: string[] = [
    `latitude=${cities.map((c) => c.lat).join(',')}`,
    `longitude=${cities.map((c) => c.lon).join(',')}`,
  ];
  if (mode === 'hourly' || mode === 'both') {
    params.push('hourly=uv_index,uv_index_clear_sky');
  }
  if (mode === 'daily' || mode === 'both') {
    params.push('daily=uv_index_max');
  }
  params.push(`timezone=${encodeURIComponent(TIMEZONE)}`);
  params.push(`forecast_days=${clampForecastDays(forecastDays)}`);
  return `/openmeteo/v1/forecast?${params.join('&')}`;
}

export class UvDataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UvDataError';
  }
}

interface FetchErrorLike {
  status?: number;
  statusText?: string;
  data?: { reason?: string; error?: string; message?: string };
}

/** Turns whatever the HTTP layer threw into a short, human readable Turkish message. */
export function describeError(err: unknown): string {
  if (err instanceof UvDataError) {
    return err.message;
  }
  if (typeof err === 'string') {
    return err;
  }
  const e = (err ?? {}) as FetchErrorLike;
  const reason = e.data?.reason ?? e.data?.error ?? e.data?.message;
  switch (e.status) {
    case undefined:
    case 0:
    case -1:
      return 'Open-Meteo\'ya ulaşılamıyor. İnternet bağlantısını ve Grafana sunucusunun dış erişimini kontrol edin.';
    case 400:
      return `Open-Meteo isteği reddetti (400)${reason ? `: ${reason}` : ''}`;
    case 429:
      return 'Open-Meteo istek limitine ulaşıldı (429). Biraz bekleyin ya da önbellek süresini artırın.';
    default:
      if (e.status >= 500) {
        return `Open-Meteo sunucu hatası (${e.status}). Daha sonra tekrar deneyin.`;
      }
      return `Beklenmeyen HTTP hatası ${e.status}${e.statusText ? ` ${e.statusText}` : ''}${reason ? `: ${reason}` : ''}`;
  }
}
