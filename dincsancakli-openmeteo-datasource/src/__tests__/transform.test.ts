import { CITIES } from '../shared/cities';
import { FIELD, FRAME_DAILY, FRAME_HOURLY } from '../shared/contract';
import { buildFrames, mergeFrames, normalizeLocations, parseLocalTime } from '../transform';
import { fakeLocations } from '../test-utils/fixtures';

const istanbulAnkara = [34, 6].map((p) => CITIES.find((c) => c.plate === p)!);

describe('parseLocalTime', () => {
  it('converts Istanbul wall-clock time to UTC epoch using the offset', () => {
    // 2026-12-13 12:00 in UTC+3 is 09:00 UTC
    expect(parseLocalTime('2026-12-13T12:00', 10800)).toBe(Date.UTC(2026, 11, 13, 9));
  });
  it('accepts date-only strings (daily data)', () => {
    expect(parseLocalTime('2026-12-13', 10800)).toBe(Date.UTC(2026, 11, 12, 21));
  });
  it('rejects garbage', () => {
    expect(() => parseLocalTime('not-a-date')).toThrow();
  });
});

describe('normalizeLocations', () => {
  it('wraps a single-location object', () => {
    expect(normalizeLocations({ latitude: 1, longitude: 2 })).toHaveLength(1);
  });
  it('keeps arrays and rejects other payloads', () => {
    expect(normalizeLocations([{}, {}])).toHaveLength(2);
    expect(() => normalizeLocations(null)).toThrow();
  });
});

describe('buildFrames', () => {
  it('produces the long-format hourly and daily frames of the contract', () => {
    const frames = buildFrames(istanbulAnkara, fakeLocations(istanbulAnkara, 2), 'both', 'A');
    expect(frames.map((f) => f.name)).toEqual([FRAME_HOURLY, FRAME_DAILY]);
    const hourly = frames[0];
    expect(hourly.fields.map((f) => f.name)).toEqual([
      FIELD.time, FIELD.city, FIELD.plate, FIELD.lat, FIELD.lon, FIELD.uv, FIELD.uvClearSky,
    ]);
    expect(hourly.length).toBe(2 * 48);
    expect(hourly.refId).toBe('A');
    const city = hourly.fields[1].values;
    expect(city[0]).toBe('İstanbul');
    expect(city[48]).toBe('Ankara');
    // first sample = 2026-12-13T00:00 Istanbul = 2026-12-12T21:00Z, UV is 0 at night
    expect(hourly.fields[0].values[0]).toBe(Date.UTC(2026, 11, 12, 21));
    expect(hourly.fields[5].values[0]).toBe(0);
    expect(hourly.fields[5].values[12]).toBe(4.5);
    const daily = frames[1];
    expect(daily.length).toBe(2 * 2);
    expect(daily.fields[3].values[0]).toBe(4.5);
  });

  it('keeps missing values as null instead of 0', () => {
    const frames = buildFrames(istanbulAnkara.slice(0, 1), fakeLocations(istanbulAnkara.slice(0, 1), 1, () => null), 'hourly');
    expect(frames).toHaveLength(1);
    expect(frames[0].fields[5].values.every((v) => v === null)).toBe(true);
  });

  it('throws a readable error when the result count does not match', () => {
    expect(() => buildFrames(istanbulAnkara, fakeLocations(istanbulAnkara.slice(0, 1)), 'hourly')).toThrow(/eşleşmiyor/);
  });

  it('throws when requested data is missing from the response', () => {
    const locs = fakeLocations(istanbulAnkara.slice(0, 1));
    delete locs[0].hourly;
    expect(() => buildFrames(istanbulAnkara.slice(0, 1), locs, 'hourly')).toThrow(/saatlik UV verisi/);
  });
});

describe('mergeFrames', () => {
  it('concatenates chunks per frame name', () => {
    const a = buildFrames(istanbulAnkara.slice(0, 1), fakeLocations(istanbulAnkara.slice(0, 1), 1), 'both');
    const b = buildFrames(istanbulAnkara.slice(1), fakeLocations(istanbulAnkara.slice(1), 1), 'both');
    const merged = mergeFrames([a, b]);
    expect(merged.map((f) => f.name)).toEqual([FRAME_HOURLY, FRAME_DAILY]);
    expect(merged[0].length).toBe(48);
  });
});
