import { MAP_HEIGHT, MAP_WIDTH, PROVINCES } from './data/provinces';

/** Harita koordinatlarında (780×335) bir dikdörtgen */
export interface Bounds {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** SVG yolundaki (M/L ile yazılmış) bütün noktaları kapsayan dikdörtgen */
export function pathBounds(d: string): Bounds {
  const nums = d.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  const b: Bounds = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (let i = 0; i + 1 < nums.length; i += 2) {
    b.x0 = Math.min(b.x0, nums[i]);
    b.x1 = Math.max(b.x1, nums[i]);
    b.y0 = Math.min(b.y0, nums[i + 1]);
    b.y1 = Math.max(b.y1, nums[i + 1]);
  }
  return b;
}

/** Her ilin sınır dikdörtgeni (plaka -> dikdörtgen), bir kez hesaplanır */
export const PROVINCE_BOUNDS = new Map(PROVINCES.map((p) => [p.plate, pathBounds(p.d)]));

/** Bir ilin görünüme sığması için gereken yakınlaştırma */
export interface FocusFit {
  /** yakınlaştırma katsayısı (1 = tüm Türkiye) */
  k: number;
  /** ilin ortası, harita koordinatlarında */
  cx: number;
  cy: number;
}

/**
 * İlin sınır dikdörtgeni görünümün `fill` kadarını kaplayacak şekilde yakınlaştırma.
 * viewW/viewH: haritanın k=1'deki genişliği/yüksekliği ile aynı birimde görünüm boyutu.
 */
export function fitProvince(
  plate: number,
  viewW = MAP_WIDTH,
  viewH = MAP_HEIGHT,
  maxK = 8,
  fill = 0.7
): FocusFit | null {
  const b = PROVINCE_BOUNDS.get(plate);
  if (!b) {
    return null;
  }
  const bw = Math.max(1, b.x1 - b.x0);
  const bh = Math.max(1, b.y1 - b.y0);
  const k = Math.max(1, Math.min(maxK, (fill * viewW) / bw, (fill * viewH) / bh));
  return { k, cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2 };
}
