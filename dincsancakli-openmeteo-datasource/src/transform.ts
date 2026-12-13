import { DataFrame, FieldType, createDataFrame } from '@grafana/data';
import { City } from './shared/cities';
import { FIELD, FRAME_DAILY, FRAME_HOURLY } from './shared/contract';
import { UvDataError } from './openmeteo';
import { OpenMeteoLocation, UvMode } from './types';

/**
 * Open-Meteo returns local wall-clock strings ("2026-12-13T14:00" / "2026-12-13") for the
 * requested timezone. Convert to epoch ms using the utc_offset_seconds of the response.
 */
export function parseLocalTime(text: string, utcOffsetSeconds = 0): number {
  const iso = text.length === 10 ? `${text}T00:00:00Z` : `${text}:00Z`;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) {
    throw new UvDataError(`Geçersiz zaman değeri: ${text}`);
  }
  return ms - utcOffsetSeconds * 1000;
}

const numOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** A single-location request returns an object, a multi-location request returns an array. */
export function normalizeLocations(payload: unknown): OpenMeteoLocation[] {
  if (Array.isArray(payload)) {
    return payload as OpenMeteoLocation[];
  }
  if (payload && typeof payload === 'object') {
    return [payload as OpenMeteoLocation];
  }
  throw new UvDataError('Open-Meteo yanıtı beklenen biçimde değil.');
}

export function buildFrames(cities: City[], locations: OpenMeteoLocation[], mode: UvMode, refId?: string): DataFrame[] {
  if (locations.length !== cities.length) {
    throw new UvDataError(
      `Open-Meteo ${cities.length} şehir için ${locations.length} sonuç döndürdü; yanıt eşleşmiyor.`
    );
  }
  const frames: DataFrame[] = [];

  if (mode === 'hourly' || mode === 'both') {
    const time: number[] = [];
    const city: string[] = [];
    const plate: number[] = [];
    const lat: number[] = [];
    const lon: number[] = [];
    const uv: Array<number | null> = [];
    const clear: Array<number | null> = [];
    cities.forEach((c, i) => {
      const h = locations[i].hourly;
      if (!h?.time || !h.uv_index) {
        throw new UvDataError(`${c.name} için saatlik UV verisi yanıtta yok.`);
      }
      const offset = locations[i].utc_offset_seconds ?? 0;
      h.time.forEach((t, k) => {
        time.push(parseLocalTime(t, offset));
        city.push(c.name);
        plate.push(c.plate);
        lat.push(c.lat);
        lon.push(c.lon);
        uv.push(numOrNull(h.uv_index?.[k]));
        clear.push(numOrNull(h.uv_index_clear_sky?.[k]));
      });
    });
    frames.push(
      createDataFrame({
        name: FRAME_HOURLY,
        refId,
        fields: [
          { name: FIELD.time, type: FieldType.time, values: time },
          { name: FIELD.city, type: FieldType.string, values: city },
          { name: FIELD.plate, type: FieldType.number, values: plate },
          { name: FIELD.lat, type: FieldType.number, values: lat },
          { name: FIELD.lon, type: FieldType.number, values: lon },
          { name: FIELD.uv, type: FieldType.number, values: uv, config: { decimals: 1, min: 0 } },
          { name: FIELD.uvClearSky, type: FieldType.number, values: clear, config: { decimals: 1, min: 0 } },
        ],
      })
    );
  }

  if (mode === 'daily' || mode === 'both') {
    const time: number[] = [];
    const city: string[] = [];
    const plate: number[] = [];
    const uvMax: Array<number | null> = [];
    cities.forEach((c, i) => {
      const d = locations[i].daily;
      if (!d?.time || !d.uv_index_max) {
        throw new UvDataError(`${c.name} için günlük UV verisi yanıtta yok.`);
      }
      const offset = locations[i].utc_offset_seconds ?? 0;
      d.time.forEach((t, k) => {
        time.push(parseLocalTime(t, offset));
        city.push(c.name);
        plate.push(c.plate);
        uvMax.push(numOrNull(d.uv_index_max?.[k]));
      });
    });
    frames.push(
      createDataFrame({
        name: FRAME_DAILY,
        refId,
        fields: [
          { name: FIELD.time, type: FieldType.time, values: time },
          { name: FIELD.city, type: FieldType.string, values: city },
          { name: FIELD.plate, type: FieldType.number, values: plate },
          { name: FIELD.uvMax, type: FieldType.number, values: uvMax, config: { decimals: 1, min: 0 } },
        ],
      })
    );
  }
  return frames;
}

/** Concatenate frames of several chunks (same field layout) into one frame per name. */
export function mergeFrames(parts: DataFrame[][]): DataFrame[] {
  if (parts.length === 1) {
    return parts[0];
  }
  const byName = new Map<string, DataFrame[]>();
  parts.flat().forEach((f) => byName.set(f.name ?? '', [...(byName.get(f.name ?? '') ?? []), f]));
  return [...byName.values()].map((group) =>
    createDataFrame({
      name: group[0].name,
      refId: group[0].refId,
      fields: group[0].fields.map((field, idx) => ({
        name: field.name,
        type: field.type,
        config: field.config,
        values: group.flatMap((g) => Array.from(g.fields[idx].values)),
      })),
    })
  );
}
