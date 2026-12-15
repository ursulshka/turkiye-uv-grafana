import { detailResolution, tilesFor, visibleMapRect } from './reliefDetail';
import { DETAIL_SCALE, DETAIL_SHADE, DETAIL_TILE } from './data/reliefDetail';
import { PROVINCE_BOUNDS } from './focus';
import { MAP_HEIGHT, MAP_WIDTH } from './data/provinces';

const base = { w: 780, h: 335, left: 0, top: 0 };
const box = { w: 780, h: 335 };

describe('Ayrıntılı kabartma katmanı', () => {
  it('yakınlaşmadan tüm harita görünür', () => {
    expect(visibleMapRect({ k: 1, tx: 0, ty: 0 }, box, base)).toEqual({ x0: 0, y0: 0, w: MAP_WIDTH, h: MAP_HEIGHT });
  });

  it('4 kat yakınlaşınca görünen bölge dörtte bire iner (paylı)', () => {
    // harita noktası (390, 167.5) panelin ortasında
    const r = visibleMapRect({ k: 4, tx: 390 - 390 * 4, ty: 167.5 - 167.5 * 4 }, box, base, 0)!;
    expect(r.w).toBeCloseTo(MAP_WIDTH / 4);
    expect(r.x0 + r.w / 2).toBeCloseTo(390);
    expect(r.y0 + r.h / 2).toBeCloseTo(167.5);
  });

  it('panel boşsa null döner', () => {
    expect(visibleMapRect({ k: 2, tx: 0, ty: 0 }, { w: 0, h: 0 }, base)).toBeNull();
  });

  it('bölgeye değen karolar bulunur', () => {
    const u = DETAIL_TILE / DETAIL_SCALE;
    expect(tilesFor({ x0: 0, y0: 0, w: u - 0.01, h: u - 0.01 })).toEqual([[0, 0]]);
    expect(tilesFor({ x0: u - 1, y0: 0, w: 2, h: 1 })).toEqual([
      [0, 0],
      [1, 0],
    ]);
  });

  it('her ilin kabartma karoları var', () => {
    for (const [plate, b] of PROVINCE_BOUNDS) {
      const keys = tilesFor({ x0: b.x0, y0: b.y0, w: b.x1 - b.x0, h: b.y1 - b.y0 }).map(([c, r]) => `${c}_${r}`);
      expect(keys.some((k) => DETAIL_SHADE[k])).toBe(true);
      expect(plate).toBeGreaterThan(0);
    }
  });

  it('çözünürlük ekranı izler ama karolardan 2 kattan ve tuval sınırından fazla olmaz', () => {
    const small = { x0: 0, y0: 0, w: 50, h: 30 };
    expect(detailResolution(small, 10, 1)).toBe(10);
    expect(detailResolution(small, 40, 2)).toBe(DETAIL_SCALE * 2);
    const big = { x0: 0, y0: 0, w: 780, h: 335 };
    expect(detailResolution(big, 20, 2) * 780).toBeLessThanOrEqual(4096 + 1e-6);
  });
});
