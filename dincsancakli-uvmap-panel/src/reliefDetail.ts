import { MAP_HEIGHT, MAP_WIDTH, PROVINCES } from './data/provinces';
import { DETAIL_SCALE, DETAIL_SHADE, DETAIL_TILE, DETAIL_WATER } from './data/reliefDetail';

/**
 * Yakınlaşınca kullanılan ayrıntılı kabartma katmanı.
 * Genel görünümdeki kabartma görüntüsü tüm Türkiye için 1755 piksel genişliğinde; bir ile yakınlaşınca
 * bulanıklaşır. Bu katman, yalnızca ekranda görünen bölge için 4 kat çözünürlüklü karoları
 * (src/img/relief/detail, scripts/make_relief_detail.py) yükleyip ekran çözünürlüğünde yeniden çizer.
 */

/** Bu yakınlaştırmanın üstünde ayrıntılı katman kullanılır */
export const DETAIL_MIN_ZOOM = 1.6;
/** Çizilecek tuvalin en büyük kenarı (piksel), bellek için sınır */
const MAX_CANVAS = 4096;
/** Bir karonun harita birimi cinsinden kenarı */
const TILE_UNITS = DETAIL_TILE / DETAIL_SCALE;

/** Harita biriminde dikdörtgen */
export interface MapRect {
  x0: number;
  y0: number;
  w: number;
  h: number;
}

/** Ekranda görünen harita bölgesi (her yandan `margin` kadar pay bırakılır, harita sınırında kesilir) */
export function visibleMapRect(
  view: { k: number; tx: number; ty: number },
  box: { w: number; h: number },
  base: { w: number; left: number; top: number },
  margin = 0.2
): MapRect | null {
  if (base.w <= 0 || box.w <= 0 || box.h <= 0) {
    return null;
  }
  const s = (base.w / MAP_WIDTH) * view.k; // ekran pikseli / harita birimi
  const x0 = (0 - base.left - view.tx) / s;
  const y0 = (0 - base.top - view.ty) / s;
  const w = box.w / s;
  const h = box.h / s;
  const ax = Math.max(0, x0 - w * margin);
  const ay = Math.max(0, y0 - h * margin);
  const bx = Math.min(MAP_WIDTH, x0 + w * (1 + margin));
  const by = Math.min(MAP_HEIGHT, y0 + h * (1 + margin));
  if (bx <= ax || by <= ay) {
    return null;
  }
  return { x0: ax, y0: ay, w: bx - ax, h: by - ay };
}

/** Dikdörtgene değen karoların [sütun, satır] listesi */
export function tilesFor(rect: MapRect): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const c0 = Math.floor(rect.x0 / TILE_UNITS);
  const c1 = Math.floor((rect.x0 + rect.w) / TILE_UNITS);
  const r0 = Math.floor(rect.y0 / TILE_UNITS);
  const r1 = Math.floor((rect.y0 + rect.h) / TILE_UNITS);
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      out.push([c, r]);
    }
  }
  return out;
}

/** Tuval çözünürlüğü (piksel / harita birimi): ekran kadar, ama karolardan 2 kattan fazla değil ve tuval sınırı içinde */
export function detailResolution(rect: MapRect, screenPerUnit: number, dpr: number): number {
  const want = Math.min(screenPerUnit * dpr, DETAIL_SCALE * 2);
  return Math.max(0.5, Math.min(want, MAX_CANVAS / rect.w, MAX_CANVAS / rect.h));
}

const images = new Map<string, Promise<HTMLImageElement | null>>();
function loadTile(url: string): Promise<HTMLImageElement | null> {
  let p = images.get(url);
  if (!p) {
    p = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => {
        images.delete(url);
        resolve(null);
      };
      img.src = url;
    });
    images.set(url, p);
  }
  return p;
}

let landPath: Path2D | null = null;
function provincesPath(): Path2D {
  if (!landPath) {
    landPath = new Path2D(PROVINCES.map((p) => p.d).join(' '));
  }
  return landPath;
}

/**
 * Ayrıntılı katmanı yeni bir tuvale çizer: UV renkleri × ayrıntılı kabartma gölgesi, il sınırlarıyla kesilir,
 * göller ve nehirler üste. Karolardan biri yüklenemezse null döner (genel görünüm kalır).
 * @param colors UV renk alanı (tüm harita, herhangi bir çözünürlükte)
 */
export async function drawDetail(
  colors: CanvasImageSource,
  rect: MapRect,
  res: number
): Promise<HTMLCanvasElement | null> {
  const tiles = tilesFor(rect);
  const shadeKeys = tiles.map(([c, r]) => `${c}_${r}`).filter((k) => DETAIL_SHADE[k]);
  const waterKeys = tiles.map(([c, r]) => `${c}_${r}`).filter((k) => DETAIL_WATER[k]);
  const [shades, waters] = await Promise.all([
    Promise.all(shadeKeys.map((k) => loadTile(DETAIL_SHADE[k]))),
    Promise.all(waterKeys.map((k) => loadTile(DETAIL_WATER[k]))),
  ]);
  if (shades.some((i) => !i) || waters.some((i) => !i)) {
    return null;
  }

  const W = Math.max(1, Math.round(rect.w * res));
  const H = Math.max(1, Math.round(rect.h * res));
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  if (!g) {
    return null;
  }
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  // Harita birimi -> tuval pikseli; karolar tam piksele yuvarlanır ki aralarında çizgi kalmasın
  const px = (x: number) => Math.round((x - rect.x0) * res);
  const py = (y: number) => Math.round((y - rect.y0) * res);
  const drawTiles = (keys: string[], imgs: Array<HTMLImageElement | null>) =>
    keys.forEach((k, i) => {
      const [c, r] = k.split('_').map(Number);
      const x = px(c * TILE_UNITS);
      const y = py(r * TILE_UNITS);
      g.drawImage(imgs[i]!, x, y, px((c + 1) * TILE_UNITS) - x, py((r + 1) * TILE_UNITS) - y);
    });

  g.drawImage(colors, px(0), py(0), px(MAP_WIDTH) - px(0), py(MAP_HEIGHT) - py(0));
  g.globalCompositeOperation = 'multiply';
  drawTiles(shadeKeys, shades);
  g.globalCompositeOperation = 'destination-in';
  g.setTransform(res, 0, 0, res, -rect.x0 * res, -rect.y0 * res);
  g.fill(provincesPath());
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  drawTiles(waterKeys, waters);
  return canvas;
}
