import { City } from '../src/shared/cities';
import { OpenMeteoLocation } from '../src/types';

/**
 * SYNTHETIC summer forecast (NOT real data). Clear-sky UV from the sun's position (same idea as the map panel's
 * mock data: UV ~ 12.5 * cos(zenith)^2.42) with a small fixed per-province factor, so that all five WHO
 * categories appear. Used only to stress-test the assistant with high UV values, which winter data cannot do.
 */
export function summerLocations(cities: City[], days = 3, startDate = '2026-07-15'): OpenMeteoLocation[] {
  const rad = Math.PI / 180;
  const start = Date.parse(`${startDate}T00:00:00Z`);
  return cities.map((c) => {
    const time: string[] = [];
    const uv: number[] = [];
    for (let d = 0; d < days; d++) {
      const dayStart = start + d * 86400_000;
      const doy = Math.floor((dayStart - Date.parse('2026-01-01T00:00:00Z')) / 86400_000) + 1;
      const decl = 23.44 * rad * Math.sin((2 * Math.PI * (284 + doy)) / 365);
      for (let h = 0; h < 24; h++) {
        time.push(`${new Date(dayStart).toISOString().slice(0, 10)}T${String(h).padStart(2, '0')}:00`);
        // hourly value = mean of the preceding hour; local clock is UTC+3
        const utcHour = h - 0.5 - 3;
        const solarTime = utcHour + c.lon / 15;
        const hourAngle = 15 * rad * (solarTime - 12);
        const cosZ = Math.sin(c.lat * rad) * Math.sin(decl) + Math.cos(c.lat * rad) * Math.cos(decl) * Math.cos(hourAngle);
        const factor = 0.88 + 0.12 * Math.abs(Math.sin(c.plate * 1.7 + d));
        const value = cosZ > 0 ? 12.5 * Math.pow(cosZ, 2.42) * factor : 0;
        uv.push(Math.round(value * 10) / 10);
      }
    }
    return {
      latitude: c.lat,
      longitude: c.lon,
      utc_offset_seconds: 10800,
      hourly: { time, uv_index: uv, uv_index_clear_sky: uv },
    } as OpenMeteoLocation;
  });
}
