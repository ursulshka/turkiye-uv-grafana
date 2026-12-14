/**
 * Kabartma görünümünün UV alanı: il il değil, her nokta için tahmini UV.
 *
 * 1) Bir noktanın UV'si, en yakın 6 il merkezinin UV değerinden uzaklığa göre ağırlıklı ortalama
 *    (IDW, "ters uzaklık ağırlıklandırma") ile bulunur. Böylece il sınırlarında keskin geçiş olmaz.
 * 2) Bu değer, noktanın rakımı ile aynı illerin ortalama rakımı arasındaki farka göre
 *    DSÖ kuralıyla düzeltilir: rakım her 1000 m arttığında UV ~%10–12 artar (burada %11 alınır).
 *
 * Sonuç TAHMİNİDİR: Open-Meteo'nun UV modeli kabadır (~40 km), ince ayrıntı rakım düzeltmesinden gelir.
 */
import { MAP_HEIGHT, MAP_WIDTH } from './data/provinces';
import { uvCategory } from './uv';

/** Kabartma görüntülerinin boyutu (piksel). Harita birimiyle oran: 2.25 */
export const IMG_W = 1755;
export const IMG_H = 754;
/** UV alanının ve yükseklik ızgarasının boyutu (görüntünün yarısı) */
export const GRID_W = 878;
export const GRID_H = 377;
/** DSÖ: 1000 m başına UV artışı (%10–12 aralığının ortası) */
export const ALTITUDE_GAIN_PER_KM = 0.11;
const K_NEAREST = 6;

export interface CityPoint {
  /** harita birimi (0..MAP_WIDTH, 0..MAP_HEIGHT) */
  x: number;
  y: number;
  /** il merkezinin rakımı, metre */
  elevation: number;
}

export interface Weights {
  idx: Uint8Array;
  w: Float32Array;
}

/** Izgara hücresinin harita birimindeki merkezi */
export function cellToMap(i: number, j: number): [number, number] {
  return [((i + 0.5) / GRID_W) * MAP_WIDTH, ((j + 0.5) / GRID_H) * MAP_HEIGHT];
}

/** Harita birimindeki noktanın ızgara hücresi (dışarıdaysa -1) */
export function mapToCell(mx: number, my: number): number {
  const i = Math.floor((mx / MAP_WIDTH) * GRID_W);
  const j = Math.floor((my / MAP_HEIGHT) * GRID_H);
  if (i < 0 || j < 0 || i >= GRID_W || j >= GRID_H) {
    return -1;
  }
  return j * GRID_W + i;
}

/**
 * Her hücre için en yakın 6 ilin sırası ve ağırlığı (1/uzaklık²). Veri değişmediği için bir kez hesaplanır.
 */
export function buildWeights(cities: CityPoint[], gw = GRID_W, gh = GRID_H): Weights {
  const n = gw * gh;
  const idx = new Uint8Array(n * K_NEAREST);
  const w = new Float32Array(n * K_NEAREST);
  const bestD = new Float64Array(K_NEAREST);
  const bestI = new Int32Array(K_NEAREST);
  for (let j = 0; j < gh; j++) {
    const my = ((j + 0.5) / gh) * MAP_HEIGHT;
    for (let i = 0; i < gw; i++) {
      const mx = ((i + 0.5) / gw) * MAP_WIDTH;
      bestD.fill(Infinity);
      for (let c = 0; c < cities.length; c++) {
        const dx = cities[c].x - mx;
        const dy = cities[c].y - my;
        const d = dx * dx + dy * dy + 1;
        if (d < bestD[K_NEAREST - 1]) {
          let k = K_NEAREST - 1;
          while (k > 0 && bestD[k - 1] > d) {
            bestD[k] = bestD[k - 1];
            bestI[k] = bestI[k - 1];
            k--;
          }
          bestD[k] = d;
          bestI[k] = c;
        }
      }
      const base = (j * gw + i) * K_NEAREST;
      for (let k = 0; k < K_NEAREST; k++) {
        idx[base + k] = bestI[k];
        w[base + k] = 1 / bestD[k];
      }
    }
  }
  return { idx, w };
}

/**
 * Her hücrenin tahmini UV'si. cityUv: illerin sırasıyla UV değeri (veri yoksa NaN).
 * Veri olmayan iller ağırlıktan çıkarılır; hiçbir komşuda veri yoksa hücre NaN olur.
 */
export function computeUvField(
  cityUv: Float32Array,
  cities: CityPoint[],
  elevation: Float32Array,
  weights: Weights,
  out: Float32Array = new Float32Array(elevation.length)
): Float32Array {
  const { idx, w } = weights;
  for (let p = 0; p < elevation.length; p++) {
    let sw = 0;
    let su = 0;
    let se = 0;
    const base = p * K_NEAREST;
    for (let k = 0; k < K_NEAREST; k++) {
      const c = idx[base + k];
      const u = cityUv[c];
      if (Number.isNaN(u)) {
        continue;
      }
      const wk = w[base + k];
      sw += wk;
      su += wk * u;
      se += wk * cities[c].elevation;
    }
    if (sw === 0) {
      out[p] = NaN;
      continue;
    }
    const dz = elevation[p] - se / sw;
    out[p] = Math.max(0, (su / sw) * (1 + (ALTITUDE_GAIN_PER_KM * dz) / 1000));
  }
  return out;
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** UV alanını DSÖ renklerine çevirir (kabartmanın üstünde biraz yumuşatılmış tonlarla). */
export function colorizeField(field: Float32Array, out = new Uint8ClampedArray(field.length * 4)): Uint8ClampedArray {
  const cache = new Map<string, [number, number, number]>();
  for (let p = 0; p < field.length; p++) {
    const v = field[p];
    const o = p * 4;
    if (Number.isNaN(v)) {
      out[o] = out[o + 1] = out[o + 2] = 120;
      out[o + 3] = 255;
      continue;
    }
    const hex = uvCategory(v).color;
    let rgb = cache.get(hex);
    if (!rgb) {
      const [r, g, b] = hexToRgb(hex);
      rgb = [r * 0.82 + 46, g * 0.82 + 46, b * 0.82 + 46];
      cache.set(hex, rgb);
    }
    out[o] = rgb[0];
    out[o + 1] = rgb[1];
    out[o + 2] = rgb[2];
    out[o + 3] = 255;
  }
  return out;
}

/** elev.png'deki kodlamayı çözer: metre = R*256 + G - 1000 */
export function decodeElevation(rgba: Uint8ClampedArray): Float32Array {
  const out = new Float32Array(rgba.length / 4);
  for (let p = 0; p < out.length; p++) {
    out[p] = rgba[p * 4] * 256 + rgba[p * 4 + 1] - 1000;
  }
  return out;
}
