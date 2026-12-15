import { FieldType, toDataFrame } from '@grafana/data';
import { dailyPeaks, fmtUv, framesToSeries, istanbulClock, pickSeries, uvCategory } from './uv';

// 2026-12-14 00:00 Istanbul = 2026-12-13T21:00Z
const T0 = Date.UTC(2026, 11, 13, 21);
const hourly = (city: string, plate: number, values: Array<number | null>, clear?: number[]) =>
  toDataFrame({
    name: 'uv_hourly',
    fields: [
      { name: 'time', type: FieldType.time, values: values.map((_, i) => T0 + i * 3600_000) },
      { name: 'city', type: FieldType.string, values: values.map(() => city) },
      { name: 'plate', type: FieldType.number, values: values.map(() => plate) },
      { name: 'uv_index', type: FieldType.number, values },
      ...(clear ? [{ name: 'uv_clear_sky', type: FieldType.number, values: clear }] : []),
    ],
  });

describe('uvCategory / fmtUv', () => {
  it('uses WHO rounding', () => {
    expect(uvCategory(2.4).label).toBe('Düşük');
    expect(uvCategory(2.5).label).toBe('Orta');
    expect(uvCategory(5.4).label).toBe('Orta');
    expect(uvCategory(5.5).label).toBe('Yüksek');
    expect(uvCategory(7.6).label).toBe('Çok Yüksek');
    expect(uvCategory(10.5).label).toBe('Aşırı');
  });
  it('formats with a decimal comma', () => {
    expect(fmtUv(7.3)).toBe('7,3');
    expect(fmtUv(4)).toBe('4');
    expect(fmtUv(0.04)).toBe('0');
  });
});

describe('framesToSeries', () => {
  it('groups the long table by province and keeps the clear-sky value', () => {
    const s = framesToSeries([hourly('Antalya', 7, [0, 1.5, 3], [0, 2, 4]), hourly('Ankara', 6, [0, 1])]);
    expect(s.map((x) => x.city).sort()).toEqual(['Ankara', 'Antalya']);
    const antalya = s.find((x) => x.plate === 7)!;
    expect(antalya.points).toHaveLength(3);
    expect(antalya.points[2]).toEqual({ time: T0 + 2 * 3600_000, uv: 3, clear: 4 });
  });

  it('skips null UV values instead of inventing numbers, and frames without uv_index (daily summary)', () => {
    const daily = toDataFrame({
      name: 'uv_daily',
      fields: [
        { name: 'time', type: FieldType.time, values: [T0] },
        { name: 'city', type: FieldType.string, values: ['Antalya'] },
        { name: 'uv_max', type: FieldType.number, values: [5] },
      ],
    });
    const s = framesToSeries([hourly('Antalya', 7, [1, null, 3]), daily]);
    expect(s).toHaveLength(1);
    expect(s[0].points.map((p) => p.uv)).toEqual([1, 3]);
  });
});

describe('pickSeries', () => {
  const s = framesToSeries([hourly('Antalya', 7, [1]), hourly('İzmir', 35, [2]), hourly('Ankara', 6, [3])]);
  it('picks by plate, by name (Turkish letters ignored) or the lowest plate by default', () => {
    expect(pickSeries(s, '35').series?.city).toBe('İzmir');
    expect(pickSeries(s, 'izmir').series?.city).toBe('İzmir');
    expect(pickSeries(s, '').series?.city).toBe('Ankara');
    expect(pickSeries(s, '').multiple).toBe(true);
  });
  it('reports an unknown province', () => {
    expect(pickSeries(s, 'Atlantis')).toMatchObject({ series: null, notFound: true });
  });
  it('handles no data', () => {
    expect(pickSeries([], '')).toEqual({ series: null, multiple: false, notFound: false });
  });
});

describe('istanbulClock / dailyPeaks', () => {
  it('reads the Turkish local clock', () => {
    expect(istanbulClock(T0)).toEqual({ date: '2026-12-14', hour: 0, minute: 0 });
    expect(istanbulClock(Date.UTC(2026, 11, 14, 20, 30))).toEqual({ date: '2026-12-14', hour: 23, minute: 30 });
  });

  it('finds one peak per Turkish day (first hour on ties) and skips all-zero days', () => {
    const values = Array.from({ length: 72 }, (_, i) => {
      const h = i % 24;
      if (i < 24) {
        return h === 12 || h === 13 ? 4.5 : 1;
      } // tie at 12 and 13 -> first
      if (i < 48) {
        return 0;
      } // zero day
      return h === 11 ? 6 : 0.5;
    });
    const s = framesToSeries([hourly('Antalya', 7, values)])[0];
    const peaks = dailyPeaks(s.points);
    expect(peaks.map((p) => [p.date, istanbulClock(p.point.time).hour, p.point.uv])).toEqual([
      ['2026-12-14', 12, 4.5],
      ['2026-12-16', 11, 6],
    ]);
  });
});
