import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { GrafanaTheme2 } from '@grafana/data';
import { IconButton } from '@grafana/ui';
import { MAP_HEIGHT, MAP_WIDTH, PROVINCES } from '../data/provinces';
import { CITY_ELEVATION } from '../data/relief';
import {
  buildWeights,
  CityPoint,
  colorizeField,
  computeUvField,
  decodeElevation,
  GRID_H,
  GRID_W,
  IMG_H,
  IMG_W,
  mapToCell,
  Weights,
} from '../reliefField';
import shadeUrl from '../img/relief/shade.png';
import waterUrl from '../img/relief/water.png';
import elevUrl from '../img/relief/elev.png';

export interface PointInfo {
  /** noktanın rakımı, metre */
  elevation: number;
  /** noktanın tahmini UV'si (il verisi + DSÖ rakım düzeltmesi) */
  uv: number;
}

interface Props {
  theme: GrafanaTheme2;
  uvByPlate: Map<number, number>;
  alertPlates: Set<number>;
  highlightPlate: number | null;
  showLabels: boolean;
  onHover: (plate: number, e: React.MouseEvent, point?: PointInfo) => void;
  onLeave: () => void;
}

const CITIES: CityPoint[] = PROVINCES.map((p) => ({ x: p.x, y: p.y, elevation: CITY_ELEVATION[p.plate] ?? 0 }));
const MIN_ZOOM = 1;
const MAX_ZOOM = 12;

// Görüntüler ve ağırlıklar bir kez yüklenir/hesaplanır, bütün paneller paylaşır
let assetsPromise: Promise<{ shade: HTMLImageElement; water: HTMLImageElement; elevation: Float32Array }> | null = null;
let weightsCache: Weights | null = null;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Görüntü yüklenemedi: ${src}`));
    img.src = src;
  });
}

function loadAssets() {
  if (!assetsPromise) {
    assetsPromise = Promise.all([loadImage(shadeUrl), loadImage(waterUrl), loadImage(elevUrl)]).then(
      ([shade, water, elevImg]) => {
        const c = document.createElement('canvas');
        c.width = GRID_W;
        c.height = GRID_H;
        const g = c.getContext('2d')!;
        g.drawImage(elevImg, 0, 0);
        return { shade, water, elevation: decodeElevation(g.getImageData(0, 0, GRID_W, GRID_H).data) };
      }
    );
    assetsPromise.catch(() => (assetsPromise = null));
  }
  return assetsPromise;
}

interface View {
  k: number;
  tx: number;
  ty: number;
}

/** Gezinilebilir kabartma harita: arazi gölgesi × tahmini UV rengi, il sınırları ve şehir merkezleri */
export const ReliefMap: React.FC<Props> = ({
  theme,
  uvByPlate,
  alertPlates,
  highlightPlate,
  showLabels,
  onHover,
  onLeave,
}) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [view, setView] = useState<View>({ k: 1, tx: 0, ty: 0 });
  const [assets, setAssets] = useState<Awaited<ReturnType<typeof loadAssets>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fieldRef = useRef<Float32Array | null>(null);
  const drag = useRef<{ x: number; y: number; tx: number; ty: number; moved: boolean } | null>(null);
  const [hoverPlate, setHoverPlate] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);

  // Panel boyutunu izle
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) {
      return;
    }
    const update = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    update();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);

  useEffect(() => {
    let alive = true;
    loadAssets()
      .then((a) => alive && setAssets(a))
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, []);

  // Haritanın panele sığan temel boyutu (yakınlaştırma 1'de)
  const base = useMemo(() => {
    const s = Math.min(box.w / MAP_WIDTH, box.h / MAP_HEIGHT) || 0;
    const w = MAP_WIDTH * s;
    const h = MAP_HEIGHT * s;
    return { w, h, left: (box.w - w) / 2, top: (box.h - h) / 2 };
  }, [box]);

  // UV alanını hesapla ve çiz: arazi gölgesi × UV rengi, Türkiye dışı kesilir, göller/nehirler üste
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!assets || !canvas) {
      return;
    }
    if (!weightsCache) {
      weightsCache = buildWeights(CITIES);
    }
    const cityUv = new Float32Array(PROVINCES.map((p) => uvByPlate.get(p.plate) ?? NaN));
    const field = computeUvField(cityUv, CITIES, assets.elevation, weightsCache, fieldRef.current ?? undefined);
    fieldRef.current = field;

    const colors = document.createElement('canvas');
    colors.width = GRID_W;
    colors.height = GRID_H;
    const cg = colors.getContext('2d')!;
    const img = cg.createImageData(GRID_W, GRID_H);
    colorizeField(field, img.data);
    cg.putImageData(img, 0, 0);

    const g = canvas.getContext('2d')!;
    g.save();
    g.clearRect(0, 0, IMG_W, IMG_H);
    g.imageSmoothingEnabled = true;
    g.globalCompositeOperation = 'source-over';
    g.drawImage(colors, 0, 0, IMG_W, IMG_H);
    g.globalCompositeOperation = 'multiply';
    g.drawImage(assets.shade, 0, 0);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(assets.shade, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.drawImage(assets.water, 0, 0);
    g.restore();
  }, [assets, uvByPlate]);

  const clamp = useCallback(
    (v: View): View => {
      const k = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v.k));
      // Harita panelin dışına tamamen kaçmasın
      const minTx = box.w - (base.left + base.w * k) - base.w * 0.25;
      const maxTx = -base.left + base.w * 0.25;
      const minTy = box.h - (base.top + base.h * k) - base.h * 0.25;
      const maxTy = -base.top + base.h * 0.25;
      return {
        k,
        tx: k === 1 ? 0 : Math.min(maxTx, Math.max(minTx, v.tx)),
        ty: k === 1 ? 0 : Math.min(maxTy, Math.max(minTy, v.ty)),
      };
    },
    [box, base]
  );

  /** (px, py) panel içi noktası sabit kalacak şekilde yakınlaştırır */
  const zoomAt = useCallback(
    (factor: number, px: number, py: number) => {
      setView((v) => {
        const k = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v.k * factor));
        const ox = base.left;
        const oy = base.top;
        const tx = px - ox - ((px - ox - v.tx) * k) / v.k;
        const ty = py - oy - ((py - oy - v.ty) * k) / v.k;
        return clamp({ k, tx, ty });
      });
    },
    [base, clamp]
  );

  // Fare tekerleği: sayfanın kaymasını engelleyip yakınlaştır (pasif olmayan dinleyici gerekir)
  useEffect(() => {
    const el = boxRef.current;
    if (!el) {
      return;
    }
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(Math.pow(1.0018, -e.deltaY), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  const toMap = (e: React.MouseEvent): [number, number] | null => {
    const el = boxRef.current;
    if (!el || base.w === 0) {
      return null;
    }
    const r = el.getBoundingClientRect();
    const sx = (e.clientX - r.left - base.left - view.tx) / view.k;
    const sy = (e.clientY - r.top - base.top - view.ty) / view.k;
    return [(sx / base.w) * MAP_WIDTH, (sy / base.h) * MAP_HEIGHT];
  };

  const pointInfo = (e: React.MouseEvent): PointInfo | undefined => {
    const m = toMap(e);
    const field = fieldRef.current;
    if (!m || !field || !assets) {
      return undefined;
    }
    const cell = mapToCell(m[0], m[1]);
    if (cell < 0 || Number.isNaN(field[cell])) {
      return undefined;
    }
    return { elevation: Math.round(assets.elevation[cell]), uv: field[cell] };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) {
      return;
    }
    drag.current = { x: e.clientX, y: e.clientY, tx: view.tx, ty: view.ty, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) {
      return;
    }
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.abs(dx) + Math.abs(dy) > 3) {
      d.moved = true;
      setDragging(true);
      onLeave();
    }
    setView((v) => clamp({ k: v.k, tx: d.tx + dx, ty: d.ty + dy }));
  };
  const onPointerUp = () => {
    drag.current = null;
    setDragging(false);
  };

  const k = view.k;
  const labelsVisible = showLabels || k >= 2.2;
  const border = 'rgba(25,25,25,0.55)';

  return (
    <div
      ref={boxRef}
      data-testid="uvmap-relief"
      style={{
        position: 'relative',
        flex: 1,
        minHeight: 0,
        width: '100%',
        overflow: 'hidden',
        cursor: dragging ? 'grabbing' : 'grab',
        touchAction: 'none',
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={(e) => {
        const r = boxRef.current!.getBoundingClientRect();
        zoomAt(2, e.clientX - r.left, e.clientY - r.top);
      }}
      onMouseLeave={() => {
        setHoverPlate(null);
        onLeave();
      }}
      onMouseMove={(e) => {
        // Denizin ya da Türkiye dışının üzerindeyken bilgi kutusu kapansın
        if ((e.target as Element).tagName?.toLowerCase() !== 'path') {
          setHoverPlate(null);
          onLeave();
        }
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: base.left,
          top: base.top,
          width: base.w,
          height: base.h,
          transformOrigin: '0 0',
          transform: `translate(${view.tx}px, ${view.ty}px) scale(${k})`,
          filter: 'drop-shadow(0 6px 10px rgba(0,0,0,0.45))',
        }}
      >
        <canvas
          ref={canvasRef}
          width={IMG_W}
          height={IMG_H}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
        />
        <svg
          viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
          preserveAspectRatio="none"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' }}
        >
          {PROVINCES.map((p) => {
            const alert = alertPlates.has(p.plate);
            const hovered = hoverPlate === p.plate;
            return (
              <path
                key={p.plate}
                d={p.d}
                fill="transparent"
                stroke={hovered ? '#ffffff' : alert ? theme.colors.text.primary : border}
                strokeWidth={hovered ? 2 : alert ? 1.4 : 0.7}
                vectorEffect="non-scaling-stroke"
                pointerEvents="all"
                onMouseMove={(e) => {
                  if (dragging) {
                    return;
                  }
                  setHoverPlate(p.plate);
                  onHover(p.plate, e, pointInfo(e));
                }}
              />
            );
          })}
          <g pointerEvents="none">
            {PROVINCES.map((p) => (
              <circle
                key={p.plate}
                cx={p.x}
                cy={p.y}
                r={2.1 / Math.sqrt(k)}
                fill="#ffffff"
                stroke="#1b1b1b"
                strokeWidth={0.8}
                vectorEffect="non-scaling-stroke"
                data-testid="relief-city"
              />
            ))}
            {PROVINCES.filter((p) => labelsVisible || p.plate === highlightPlate).map((p) => {
              const hl = p.plate === highlightPlate;
              return (
                <text
                  key={p.plate}
                  x={p.x}
                  y={p.y - 4.5 / Math.sqrt(k)}
                  fontSize={(hl ? 11 : 8.5) / Math.sqrt(k)}
                  fontWeight={hl ? 'bold' : 600}
                  textAnchor="middle"
                  fill="#ffffff"
                  stroke="rgba(0,0,0,0.75)"
                  strokeWidth={2.4 / Math.sqrt(k)}
                  paintOrder="stroke"
                >
                  {p.name}
                </text>
              );
            })}
            {highlightPlate !== null &&
              PROVINCES.filter((p) => p.plate === highlightPlate).map((p) => (
                <circle
                  key="hl"
                  cx={p.x}
                  cy={p.y}
                  r={7 / Math.sqrt(k)}
                  fill="none"
                  stroke={theme.colors.primary.main}
                  strokeWidth={3}
                  vectorEffect="non-scaling-stroke"
                  data-testid="uvmap-highlight"
                />
              ))}
          </g>
        </svg>
      </div>

      {/* Yakınlaştırma düğmeleri */}
      <div
        style={{
          position: 'absolute',
          left: 6,
          top: 6,
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
          background: theme.colors.background.primary,
          border: `1px solid ${theme.colors.border.weak}`,
          borderRadius: theme.shape.radius.default,
          padding: 2,
        }}
        onPointerDown={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
      >
        <IconButton name="plus" tooltip="Yakınlaştır" onClick={() => zoomAt(1.6, box.w / 2, box.h / 2)} />
        <IconButton name="minus" tooltip="Uzaklaştır" onClick={() => zoomAt(1 / 1.6, box.w / 2, box.h / 2)} />
        <IconButton name="expand-arrows" tooltip="Tüm Türkiye" onClick={() => setView({ k: 1, tx: 0, ty: 0 })} />
      </div>
      {k > 1.05 && (
        <div
          style={{
            position: 'absolute',
            right: 8,
            bottom: 6,
            fontSize: theme.typography.bodySmall.fontSize,
            color: theme.colors.text.secondary,
            pointerEvents: 'none',
          }}
        >
          {k.toFixed(1)}×
        </div>
      )}
      {(error || !assets) && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeItems: 'center',
            color: theme.colors.text.secondary,
          }}
        >
          {error ?? 'Kabartma yükleniyor…'}
        </div>
      )}
    </div>
  );
};
