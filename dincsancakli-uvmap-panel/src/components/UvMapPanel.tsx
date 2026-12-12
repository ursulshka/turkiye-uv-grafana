import React, { useEffect, useMemo, useRef, useState } from 'react';
import { dateTimeFormat, GrafanaTheme2, PanelProps } from '@grafana/data';
import { css } from '@emotion/css';
import { IconButton, useStyles2, useTheme2 } from '@grafana/ui';
import { COURSE, DEVELOPERS, UvMapOptions } from '../types';
import { MAP_HEIGHT, MAP_WIDTH, PROVINCES, Province } from '../data/provinces';
import { defaultTimeIndex, framesToRecords, normalizeName, uniqueTimes, uvCategory, UV_CATEGORIES } from '../uv';

interface Props extends PanelProps<UvMapOptions> {}

// İl adından plakaya hızlı arama tablosu ("istanbul" -> 34)
const PLATE_BY_NAME = new Map(PROVINCES.map((p) => [normalizeName(p.name), p.plate]));

interface Hover {
  province: Province;
  x: number;
  y: number;
}

export const UvMapPanel: React.FC<Props> = ({ options, data, width, height, timeZone }) => {
  const theme = useTheme2();
  const styles = useStyles2(getStyles);

  // 1) Grafana'dan gelen veriyi ortak formata çevir
  const records = useMemo(() => framesToRecords(data.series), [data.series]);
  const times = useMemo(() => uniqueTimes(records), [records]);

  // 2) Zaman kaydırıcısının konumu (hangi saat gösteriliyor)
  // Kullanıcının seçtiği saat (null = henüz seçmedi, varsayılanı kullan).
  // Veri yenilendiğinde seçilen saat hâlâ varsa korunur.
  const [pickedTime, setPickedTime] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [openedAt] = useState(() => Date.now()); // panelin açıldığı an
  const fallbackIndex = useMemo(() => defaultTimeIndex(times, records, openedAt), [times, records, openedAt]);
  const pickedIndex = pickedTime === null ? -1 : times.indexOf(pickedTime);
  const timeIndex = pickedIndex >= 0 ? pickedIndex : fallbackIndex;

  // Oynat düğmesi: her 700 ms'de bir sonraki saate geç
  useEffect(() => {
    if (!playing || times.length < 2) {
      return;
    }
    const id = setInterval(() => {
      setPickedTime((prev) => {
        const i = prev === null ? fallbackIndex : Math.max(0, times.indexOf(prev));
        return times[(i + 1) % times.length];
      });
    }, 700);
    return () => clearInterval(id);
  }, [playing, times, fallbackIndex]);

  const currentTime = times[Math.min(timeIndex, times.length - 1)];

  // 3) Seçili saatte her ilin UV değeri: plaka -> UV
  const uvByPlate = useMemo(() => {
    const m = new Map<number, number>();
    for (const r of records) {
      if (r.time !== currentTime) {
        continue;
      }
      const plate = r.plate ?? (r.city ? PLATE_BY_NAME.get(normalizeName(r.city)) : undefined);
      if (plate !== undefined) {
        m.set(plate, r.uv);
      }
    }
    return m;
  }, [records, currentTime]);

  const [hover, setHover] = useState<Hover | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const onMove = (p: Province) => (e: React.MouseEvent) => {
    const box = wrapperRef.current?.getBoundingClientRect();
    setHover({ province: p, x: e.clientX - (box?.left ?? 0), y: e.clientY - (box?.top ?? 0) });
  };

  const hasData = times.length > 0;
  const noValueFill = theme.colors.background.secondary;
  const showAreas = options.displayMode !== 'points';
  const showPoints = options.displayMode !== 'areas';

  // Panel boyutuna göre nokta ve yazı büyüklüğü (küçük panelde de okunur kalsın)
  const scale = MAP_WIDTH / Math.max(200, width);
  const pointR = Math.max(3.5, 6 * scale * 0.9);
  const fontSize = Math.max(6, 9 * scale * 0.9);

  const hoverUv = hover ? uvByPlate.get(hover.province.plate) : undefined;

  return (
    <div ref={wrapperRef} className={styles.wrapper} style={{ width, height }} data-testid="uvmap-panel">
      {/* Üst çubuk: saat bilgisi ve zaman kaydırıcısı */}
      <div className={styles.toolbar}>
        {hasData ? (
          <>
            <IconButton
              name={playing ? 'pause' : 'play'}
              tooltip={playing ? 'Durdur' : 'Saatleri oynat'}
              onClick={() => setPlaying((p) => !p)}
            />
            <span className={styles.timeLabel} data-testid="uvmap-time">
              {dateTimeFormat(currentTime, { format: 'DD.MM.YYYY HH:mm', timeZone })}
            </span>
            <input
              className={styles.slider}
              type="range"
              min={0}
              max={Math.max(0, times.length - 1)}
              value={Math.min(timeIndex, times.length - 1)}
              onChange={(e) => {
                setPlaying(false);
                setPickedTime(times[Number(e.target.value)]);
              }}
              aria-label="Zaman kaydırıcısı"
            />
          </>
        ) : (
          <span className={styles.noData} data-testid="uvmap-nodata">
            Veri yok: sorgu UV verisi döndürmedi (beklenen alanlar: time, city/plate, uv_index)
          </span>
        )}
      </div>

      {/* Harita */}
      <svg
        className={styles.map}
        viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
        preserveAspectRatio="xMidYMid meet"
        onMouseLeave={() => setHover(null)}
      >
        <g>
          {PROVINCES.map((p) => {
            const uv = uvByPlate.get(p.plate);
            const fill = showAreas && uv !== undefined ? uvCategory(uv).color : noValueFill;
            return (
              <path
                key={p.plate}
                d={p.d}
                fill={fill}
                fillOpacity={showAreas && uv !== undefined ? 0.75 : 1}
                stroke={theme.colors.background.primary}
                strokeWidth={0.8}
                onMouseMove={onMove(p)}
                className={styles.province}
              />
            );
          })}
        </g>
        {showPoints && (
          <g>
            {PROVINCES.map((p) => {
              const uv = uvByPlate.get(p.plate);
              return (
                <circle
                  key={p.plate}
                  cx={p.x}
                  cy={p.y}
                  r={pointR}
                  fill={uv !== undefined ? uvCategory(uv).color : noValueFill}
                  stroke={theme.colors.text.primary}
                  strokeOpacity={0.6}
                  strokeWidth={0.8}
                  onMouseMove={onMove(p)}
                />
              );
            })}
          </g>
        )}
        {options.showLabels && (
          <g pointerEvents="none">
            {PROVINCES.map((p) => (
              <text
                key={p.plate}
                x={p.x}
                y={p.y - pointR - 2}
                fontSize={fontSize}
                textAnchor="middle"
                fill={theme.colors.text.primary}
              >
                {p.name}
              </text>
            ))}
          </g>
        )}
      </svg>

      {/* Fareyle üzerine gelince açılan bilgi kutusu */}
      {hover && (
        <div
          className={styles.tooltip}
          style={{ left: Math.min(hover.x + 12, width - 170), top: Math.max(0, hover.y - 10) }}
          data-testid="uvmap-tooltip"
        >
          <strong>{hover.province.name}</strong> <span className={styles.muted}>({hover.province.plate})</span>
          <br />
          {hoverUv !== undefined ? (
            <>
              UV: <strong>{hoverUv.toFixed(1)}</strong>{' '}
              <span className={styles.chip} style={{ background: uvCategory(hoverUv).color }} />{' '}
              {uvCategory(hoverUv).label}
            </>
          ) : (
            <span className={styles.muted}>Bu il için veri yok</span>
          )}
        </div>
      )}

      {/* Alt kısım: DSÖ renk açıklaması ve geliştirici adları */}
      <div className={styles.footer}>
        {options.showLegend && (
          <div className={styles.legend} data-testid="uvmap-legend">
            {UV_CATEGORIES.map((c) => (
              <span key={c.key} className={styles.legendItem}>
                <span className={styles.chip} style={{ background: c.color }} />
                {c.label} <span className={styles.muted}>{c.range}</span>
              </span>
            ))}
          </div>
        )}
        <div className={styles.credits}>
          <span data-testid="uvmap-developers">
            Developed by <strong>{DEVELOPERS}</strong> · {COURSE}
          </span>
          <span className={styles.muted}>Harita: Natural Earth · UV kategorileri: DSÖ</span>
        </div>
      </div>
    </div>
  );
};

const getStyles = (theme: GrafanaTheme2) => ({
  wrapper: css`
    position: relative;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    font-size: ${theme.typography.bodySmall.fontSize};
  `,
  toolbar: css`
    display: flex;
    align-items: center;
    gap: ${theme.spacing(1)};
    min-height: 28px;
  `,
  timeLabel: css`
    font-weight: ${theme.typography.fontWeightMedium};
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  `,
  slider: css`
    flex: 1;
    min-width: 60px;
    accent-color: ${theme.colors.primary.main};
  `,
  noData: css`
    color: ${theme.colors.text.secondary};
  `,
  map: css`
    flex: 1;
    min-height: 0;
    width: 100%;
  `,
  province: css`
    transition: fill 0.4s ease;
    &:hover {
      stroke: ${theme.colors.text.primary};
      stroke-width: 1.5;
    }
  `,
  tooltip: css`
    position: absolute;
    pointer-events: none;
    padding: ${theme.spacing(0.75, 1)};
    background: ${theme.colors.background.primary};
    border: 1px solid ${theme.colors.border.medium};
    border-radius: ${theme.shape.radius.default};
    box-shadow: ${theme.shadows.z2};
    min-width: 150px;
    z-index: 1;
  `,
  footer: css`
    display: flex;
    flex-direction: column;
    gap: 2px;
  `,
  legend: css`
    display: flex;
    flex-wrap: wrap;
    gap: ${theme.spacing(1.5)};
  `,
  legendItem: css`
    display: inline-flex;
    align-items: center;
    gap: 4px;
    white-space: nowrap;
  `,
  chip: css`
    display: inline-block;
    width: 10px;
    height: 10px;
    border-radius: 2px;
  `,
  credits: css`
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: ${theme.spacing(1)};
  `,
  muted: css`
    color: ${theme.colors.text.secondary};
  `,
});
