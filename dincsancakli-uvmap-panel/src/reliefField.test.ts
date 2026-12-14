import {
  ALTITUDE_GAIN_PER_KM,
  buildWeights,
  colorizeField,
  computeUvField,
  decodeElevation,
  GRID_H,
  GRID_W,
  mapToCell,
} from './reliefField';

// Küçük bir deneme ızgarası: 4x2 hücre, 2 il
const cities = [
  { x: 100, y: 100, elevation: 0 },
  { x: 600, y: 200, elevation: 1000 },
];

describe('kabartma UV alanı', () => {
  it('her hücre için en yakın ilin ağırlığı en büyüktür', () => {
    const w = buildWeights(cities, 4, 2);
    // ilk hücre (sol üst) 1. ile daha yakın
    expect(w.idx[0]).toBe(0);
    expect(w.w[0]).toBeGreaterThan(w.w[1]);
  });

  it('rakım, illerin ortalamasıyla aynıysa UV, illerin ağırlıklı ortalamasıdır', () => {
    const weights = { idx: new Uint8Array([0, 1, 0, 0, 0, 0]), w: new Float32Array([1, 1, 0, 0, 0, 0]) };
    const uv = computeUvField(new Float32Array([4, 6]), cities, new Float32Array([500]), weights);
    expect(uv[0]).toBeCloseTo(5);
  });

  it('DSÖ kuralı: 1000 m daha yüksekteki noktada UV %11 artar', () => {
    const weights = { idx: new Uint8Array([0, 0, 0, 0, 0, 0]), w: new Float32Array([1, 0, 0, 0, 0, 0]) };
    const uv = computeUvField(new Float32Array([5, NaN]), cities, new Float32Array([1000]), weights);
    expect(uv[0]).toBeCloseTo(5 * (1 + ALTITUDE_GAIN_PER_KM));
  });

  it('verisi olmayan iller hesaba katılmaz; hiç veri yoksa sonuç NaN', () => {
    const weights = { idx: new Uint8Array([0, 1, 0, 0, 0, 0]), w: new Float32Array([1, 1, 0, 0, 0, 0]) };
    const one = computeUvField(new Float32Array([NaN, 6]), cities, new Float32Array([1000]), weights);
    expect(one[0]).toBeCloseTo(6);
    const none = computeUvField(new Float32Array([NaN, NaN]), cities, new Float32Array([1000]), weights);
    expect(Number.isNaN(none[0])).toBe(true);
  });

  it('UV değerlerini DSÖ renklerine çevirir', () => {
    const rgba = colorizeField(new Float32Array([1, 12, NaN]));
    expect(Array.from(rgba.slice(0, 4))).toEqual([110, 194, 46, 255]); // yeşil (yumuşatılmış)
    expect(rgba[4 + 2]).toBeGreaterThan(rgba[4 + 1]); // mor: mavi > yeşil
    expect(Array.from(rgba.slice(8, 12))).toEqual([120, 120, 120, 255]); // veri yok: gri
  });

  it('harita koordinatını ızgara hücresine çevirir', () => {
    expect(mapToCell(0, 0)).toBe(0);
    expect(mapToCell(-1, 10)).toBe(-1);
    expect(mapToCell(779.9, 334.9)).toBe(GRID_W * GRID_H - 1);
  });

  it('yükseklik kodlamasını çözer (R*256 + G - 1000)', () => {
    expect(Array.from(decodeElevation(new Uint8ClampedArray([3, 232, 0, 255, 23, 112, 0, 255])))).toEqual([0, 5000]);
  });
});
