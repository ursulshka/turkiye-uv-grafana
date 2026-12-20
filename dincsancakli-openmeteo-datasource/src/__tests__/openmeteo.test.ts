import { CITIES } from '../shared/cities';
import {
  buildForecastPath,
  chunk,
  clampForecastDays,
  describeError,
  UvDataError,
  describeLlmError,
} from '../openmeteo';

describe('buildForecastPath', () => {
  it('builds one multi-location request for all 81 provinces', () => {
    const path = buildForecastPath(CITIES, 2, 'both');
    const url = new URL(`https://x${path}`);
    expect(url.pathname).toBe('/openmeteo/v1/forecast');
    expect(url.searchParams.get('latitude')!.split(',')).toHaveLength(81);
    expect(url.searchParams.get('longitude')!.split(',')).toHaveLength(81);
    expect(url.searchParams.get('hourly')).toBe('uv_index,uv_index_clear_sky');
    expect(url.searchParams.get('daily')).toBe('uv_index_max');
    expect(url.searchParams.get('timezone')).toBe('Europe/Istanbul');
    expect(url.searchParams.get('forecast_days')).toBe('2');
  });
  it('omits unused parameter groups', () => {
    expect(buildForecastPath(CITIES.slice(0, 1), 1, 'hourly')).not.toContain('daily=');
    expect(buildForecastPath(CITIES.slice(0, 1), 1, 'daily')).not.toContain('hourly=');
  });
  it('refuses an empty city list', () => {
    expect(() => buildForecastPath([], 1, 'both')).toThrow();
  });
});

describe('helpers', () => {
  it('clamps forecast days to 1..7', () => {
    expect(clampForecastDays(0)).toBe(1);
    expect(clampForecastDays(99)).toBe(7);
    expect(clampForecastDays(NaN)).toBe(2);
    expect(clampForecastDays(3.4)).toBe(3);
  });
  it('chunks arrays', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });
});

describe('describeError', () => {
  it('explains an unreachable API', () => {
    expect(describeError({ status: 0 })).toMatch(/ulaşılamıyor/);
    expect(describeError({})).toMatch(/ulaşılamıyor/);
  });
  it('explains rate limiting', () => {
    expect(describeError({ status: 429 })).toMatch(/limit/);
  });
  it('includes the API reason for 400', () => {
    expect(describeError({ status: 400, data: { reason: 'Latitude must be in range' } })).toMatch(/Latitude must be/);
  });
  it('handles server errors and our own errors', () => {
    expect(describeError({ status: 503 })).toMatch(/503/);
    expect(describeError(new UvDataError('merhaba'))).toBe('merhaba');
  });
});

describe('describeLlmError', () => {
  it('yanlış model ya da adres (400) için Open-Meteo değil yapay zekâ servisini söyler', () => {
    const msg = describeLlmError({ status: 400, data: { error: { message: 'meta/x:free is not a valid model ID' } } });
    expect(msg).toContain('Yapay zekâ servisi isteği reddetti (400): meta/x:free is not a valid model ID');
    expect(msg).toContain('UV_AI_MODEL');
    expect(msg).not.toContain('Open-Meteo');
  });

  it('anahtar, kredi, limit ve ağ hatalarını ayırır', () => {
    expect(describeLlmError({ status: 401 })).toContain('UV_AI_API_KEY');
    expect(describeLlmError({ status: 402 })).toContain('kredi');
    expect(describeLlmError({ status: 429 })).toContain('limit');
    expect(describeLlmError({})).toContain('ulaşılamadı');
  });
});
