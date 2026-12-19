import { FieldType, toDataFrame } from '@grafana/data';
import {
  citiesOverThreshold,
  defaultTimeIndex,
  framesToRecords,
  normalizeName,
  uniqueTimes,
  uvCategory,
  whoAdvice,
  emptyStateMessage,
} from './uv';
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

  it('UV alanı olmayan çerçeveyi atlar (veri kaynağının günlük çerçevesi)', () => {
    const daily = toDataFrame({
      name: 'uv_daily',
      fields: [
        { name: 'time', type: FieldType.time, values: [1] },
        { name: 'city', type: FieldType.string, values: ['İzmir'] },
        { name: 'plate', type: FieldType.number, values: [35] },
        { name: 'uv_max', type: FieldType.number, values: [9.4] },
      ],
    });
    expect(framesToRecords([daily])).toEqual([]);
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

describe('citiesOverThreshold (uyarı kartı)', () => {
  const names = new Map([
    [7, 'Antalya'],
    [34, 'İstanbul'],
    [33, 'Mersin'],
  ]);
  const uv = new Map([
    [7, 11.4],
    [34, 7.4],
    [33, 7.6],
  ]);
  it('eşiği aşan illeri en yüksekten başlayarak sıralar', () => {
    expect(citiesOverThreshold(uv, names, 8).map((a) => a.name)).toEqual(['Antalya', 'Mersin']);
  });
  it('yuvarlanmış değeri kullanır (7.4 -> 7, eşik 8 değil)', () => {
    expect(citiesOverThreshold(uv, names, 8).some((a) => a.name === 'İstanbul')).toBe(false);
  });
  it('eşiği aşan il yoksa boş liste döner', () => {
    expect(citiesOverThreshold(uv, names, 12)).toEqual([]);
  });
});

describe('whoAdvice (DSÖ genel önerisi)', () => {
  it('seviyeye göre doğru koruma grubunu verir', () => {
    expect(whoAdvice(1)).toMatch(/^Koruma gerekmez/);
    expect(whoAdvice(5)).toMatch(/^Koruma gerekir/);
    expect(whoAdvice(9)).toMatch(/^Ekstra koruma/);
  });
});

describe('Veri yokken gösterilen mesaj', () => {
  it('sorgu hatasını olduğu gibi gösterir', () => {
    expect(emptyStateMessage('Error', [{ message: "Open-Meteo'ya ulaşılamadı (ağ hatası)" }])).toBe(
      "Veri alınamadı: Open-Meteo'ya ulaşılamadı (ağ hatası)"
    );
  });
  it('ilk yüklemede "Yükleniyor…" yazar', () => {
    expect(emptyStateMessage('Loading', undefined)).toBe('Yükleniyor…');
  });
  it('hata ve yükleme yoksa ne beklendiğini söyler', () => {
    expect(emptyStateMessage('Done', [])).toContain('Veri yok');
  });
});
