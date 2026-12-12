import { FieldType, toDataFrame } from '@grafana/data';
import { defaultTimeIndex, framesToRecords, normalizeName, uniqueTimes, uvCategory } from './uv';
import { PROVINCES } from './data/provinces';

describe('uvCategory (DSÖ kategorileri)', () => {
  it.each([
    [0, 'Düşük'],
    [2.4, 'Düşük'],
    [2.5, 'Orta'],
    [5, 'Orta'],
    [6, 'Yüksek'],
    [7.4, 'Yüksek'],
    [8, 'Çok Yüksek'],
    [10.4, 'Çok Yüksek'],
    [11, 'Aşırı'],
    [14, 'Aşırı'],
  ])('UV %p -> %p', (uv, label) => {
    expect(uvCategory(uv).label).toBe(label);
  });
});

describe('normalizeName', () => {
  it('Türkçe karakterleri sadeleştirir', () => {
    expect(normalizeName('İstanbul')).toBe('istanbul');
    expect(normalizeName('ŞIRNAK')).toBe('sirnak');
    expect(normalizeName('Elâzığ')).toBe('elazig');
    expect(normalizeName('Uv_Index')).toBe('uv_index');
  });
});

describe('framesToRecords', () => {
  it('uzun tablo biçimini okur (ortak format)', () => {
    const frame = toDataFrame({
      fields: [
        { name: 'time', type: FieldType.string, values: ['2026-07-15T12:00:00+03:00', '2026-07-15T12:00:00+03:00'] },
        { name: 'city', type: FieldType.string, values: ['İzmir', 'Van'] },
        { name: 'plate', type: FieldType.number, values: [35, 65] },
        { name: 'uv_index', type: FieldType.number, values: [9.1, 10.2] },
      ],
    });
    const recs = framesToRecords([frame]);
    expect(recs).toHaveLength(2);
    expect(recs[0]).toMatchObject({ plate: 35, city: 'İzmir', uv: 9.1, time: Date.parse('2026-07-15T09:00:00Z') });
  });

  it('il başına ayrı zaman serisi biçimini okur (il adı etikette)', () => {
    const frame = toDataFrame({
      fields: [
        { name: 'Time', type: FieldType.time, values: [1, 2] },
        { name: 'uv', type: FieldType.number, values: [3, 4], labels: { city: 'Ankara' } },
      ],
    });
    const recs = framesToRecords([frame]);
    expect(recs.map((r) => r.city)).toEqual(['Ankara', 'Ankara']);
  });

  it('eksik veya bozuk satırları atlar', () => {
    const frame = toDataFrame({
      fields: [
        { name: 'time', type: FieldType.time, values: [1, 2] },
        { name: 'uv_index', type: FieldType.number, values: [null, 5] },
      ],
    });
    expect(framesToRecords([frame])).toHaveLength(1);
  });
});

describe('defaultTimeIndex', () => {
  const recs = [
    { time: 10, uv: 1 },
    { time: 20, uv: 8 },
    { time: 30, uv: 2 },
  ];
  const times = uniqueTimes(recs);
  it('şimdi veri aralığındaysa en yakın saati seçer', () => {
    expect(defaultTimeIndex(times, recs, 29)).toBe(2);
  });
  it('aralık dışındaysa ortalama UV en yüksek saati seçer', () => {
    expect(defaultTimeIndex(times, recs, 1000)).toBe(1);
  });
});

describe('harita verisi', () => {
  it('81 il var ve plakalar 1-81', () => {
    expect(PROVINCES).toHaveLength(81);
    expect(PROVINCES.map((p) => p.plate)).toEqual(Array.from({ length: 81 }, (_, i) => i + 1));
  });
});
