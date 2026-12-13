import { City } from '../shared/cities';
import { OpenMeteoLocation } from '../types';

/** Builds a response shaped like the Open-Meteo docs: one object per location (UTC+3). */
export function fakeLocations(cities: City[], days = 2, uvAt: (hour: number, plate: number) => number | null = defaultUv) {
  return cities.map<OpenMeteoLocation>((c) => {
    const time: string[] = [];
    const uv: Array<number | null> = [];
    for (let d = 0; d < days; d++) {
      for (let h = 0; h < 24; h++) {
        const date = new Date(Date.UTC(2026, 11, 13 + d, h));
        time.push(date.toISOString().slice(0, 13) + ':00');
        uv.push(uvAt(h, c.plate));
      }
    }
    return {
      latitude: c.lat,
      longitude: c.lon,
      utc_offset_seconds: 10800,
      hourly: { time, uv_index: uv, uv_index_clear_sky: uv.map((v) => (v === null ? null : v + 1)) },
      daily: {
        time: Array.from({ length: days }, (_, d) => new Date(Date.UTC(2026, 11, 13 + d)).toISOString().slice(0, 10)),
        uv_index_max: Array.from({ length: days }, () => 4.5),
      },
    };
  });
}

function defaultUv(hour: number): number {
  // zero at night, peak 4.5 at 12:00
  return Math.max(0, Math.round((4.5 - Math.abs(hour - 12) * 0.75) * 10) / 10);
}
