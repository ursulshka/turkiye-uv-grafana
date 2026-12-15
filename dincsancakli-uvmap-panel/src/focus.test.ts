import { fitProvince, pathBounds, PROVINCE_BOUNDS } from './focus';
import { MAP_HEIGHT, MAP_WIDTH, PROVINCES } from './data/provinces';

describe('İle yakınlaşma hesabı', () => {
  it('SVG yolunun sınır dikdörtgenini bulur', () => {
    expect(pathBounds('M10,20L30,5L-4,12.5Z')).toEqual({ x0: -4, y0: 5, x1: 30, y1: 20 });
  });

  it('81 ilin hepsinin dikdörtgeni var ve il merkezi içinde', () => {
    expect(PROVINCE_BOUNDS.size).toBe(81);
    for (const p of PROVINCES) {
      const b = PROVINCE_BOUNDS.get(p.plate)!;
      expect(p.x).toBeGreaterThanOrEqual(b.x0 - 1);
      expect(p.x).toBeLessThanOrEqual(b.x1 + 1);
      expect(p.y).toBeGreaterThanOrEqual(b.y0 - 1);
      expect(p.y).toBeLessThanOrEqual(b.y1 + 1);
    }
  });

  it('küçük il daha çok, büyük il daha az büyür; il görünüme sığar', () => {
    const yalova = fitProvince(77)!; // küçük
    const konya = fitProvince(42)!; // büyük
    expect(yalova.k).toBeGreaterThan(konya.k);
    expect(konya.k).toBeGreaterThan(1);
    for (const plate of [77, 42, 34, 30]) {
      const f = fitProvince(plate)!;
      const b = PROVINCE_BOUNDS.get(plate)!;
      expect((b.x1 - b.x0) * f.k).toBeLessThanOrEqual(MAP_WIDTH * 0.7 + 1e-6);
      expect((b.y1 - b.y0) * f.k).toBeLessThanOrEqual(MAP_HEIGHT * 0.7 + 1e-6);
    }
  });

  it('yakınlaştırma sınırı aşılmaz, olmayan plaka null döner', () => {
    expect(fitProvince(77, MAP_WIDTH, MAP_HEIGHT, 3)!.k).toBe(3);
    expect(fitProvince(99)).toBeNull();
  });
});
