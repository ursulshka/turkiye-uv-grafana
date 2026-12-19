import React, { useEffect, useMemo, useState } from 'react';
import { PanelProps } from '@grafana/data';
import { useTheme2 } from '@grafana/ui';
import { COURSE, DEFAULT_OPTIONS, DEVELOPERS, UvTrendOptions } from '../types';
import { UV_CATEGORIES, dailyPeaks, fmtUv, framesToSeries, istanbulClock, pickSeries, uvCategory } from '../uv';

interface Props extends PanelProps<UvTrendOptions> {}

const MARGIN = { left: 34, right: 14, top: 12, bottom: 34 };
const HOUR = 3600_000;
const hh = (h: number) => `${String(h).padStart(2, '0')}:00`;

function dayLabel(date: string, today: string): string {
  const d = (s: string) => Date.parse(`${s}T00:00:00Z`);
  const diff = Math.round((d(date) - d(today)) / 86400_000);
  if (diff === 0) {
    return 'Bugün';
  }
  if (diff === 1) {
    return 'Yarın';
  }
  const [, m, day] = date.split('-');
  return `${day}.${m}`;
}

export const UvTrendPanel: React.FC<Props> = ({ options, data, width, height }) => {
  const theme = useTheme2();
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const [hover, setHover] = useState<number | null>(null);
  // the "now" line and "Bugün/Yarın" labels follow the clock (re-checked every minute)
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const series = useMemo(() => framesToSeries(data.series), [data.series]);
  const picked = useMemo(() => pickSeries(series, opts.city), [series, opts.city]);

  const textColor = theme.colors.text.primary;
  const muted = theme.colors.text.secondary;
  const grid = theme.colors.border.weak;

  const footer = (
    <div
      style={{ fontSize: 11, color: muted, lineHeight: '16px', height: 20, overflow: 'hidden', whiteSpace: 'nowrap' }}
    >
      <span data-testid="uv-trend-names">
        Developed by {DEVELOPERS} · {COURSE}
      </span>{' '}
      · Open-Meteo tahmini, ölçüm değildir
    </div>
  );

  if (!picked.series || picked.series.points.length === 0) {
    // Sorgu hata verdiyse hatanın kendisi (veri kaynağı Türkçe ve anlaşılır yazar), ilk yüklemede "Yükleniyor…"
    const queryError = (data.errors ?? []).find((e) => e.message)?.message;
    const msg = queryError
      ? `Veri alınamadı: ${queryError}`
      : data.state === 'Loading'
        ? 'Yükleniyor…'
        : picked.notFound
          ? `"${opts.city}" ili veride yok.`
          : 'Veri yok. Sorguyu "Türkiye UV (Open-Meteo)" veri kaynağıyla, Veri = "Sadece saatlik" ve Şehirler = bir il (ya da $city) olarak çalıştırın.';
    return (
      <div style={{ width, height, padding: 8, color: textColor }}>
        <div
          data-testid="uv-trend-empty"
          style={{
            height: height - 28,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            color: muted,
          }}
        >
          {msg}
        </div>
        {footer}
      </div>
    );
  }

  const { city, points } = picked.series;
  const t0 = points[0].time;
  const t1 = points[points.length - 1].time;
  const maxUv = Math.max(...points.map((p) => p.uv), ...points.map((p) => p.clear ?? 0));
  const yMax = Math.max(11, Math.ceil(maxUv) + 1);

  const headerH = 22;
  const svgH = Math.max(120, height - headerH - 24);
  const svgW = Math.max(120, width - 16);
  const plotW = Math.max(60, svgW - MARGIN.left - MARGIN.right);
  const plotH = svgH - MARGIN.top - MARGIN.bottom;
  const x = (t: number) => MARGIN.left + (t1 === t0 ? plotW / 2 : ((t - t0) / (t1 - t0)) * plotW);
  const y = (v: number) => MARGIN.top + plotH - (Math.min(v, yMax) / yMax) * plotH;

  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.time).toFixed(1)},${y(p.uv).toFixed(1)}`).join(' ');
  const area = `${line} L${x(t1).toFixed(1)},${y(0).toFixed(1)} L${x(t0).toFixed(1)},${y(0).toFixed(1)} Z`;
  const hasClear = opts.showClearSky && points.some((p) => p.clear !== null);
  const clearPath = points
    .filter((p) => p.clear !== null)
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.time).toFixed(1)},${y(p.clear as number).toFixed(1)}`)
    .join(' ');

  const pxPerHour = plotW / Math.max(1, (t1 - t0) / HOUR);
  const step = pxPerHour * 3 >= 30 ? 3 : pxPerHour * 6 >= 30 ? 6 : 12;
  const today = istanbulClock(now).date;
  const clocks = points.map((p) => ({ p, c: istanbulClock(p.time) }));
  const ticks = clocks.filter(({ c }) => c.hour % step === 0 && c.minute === 0);
  const dayStarts = clocks.filter(({ c }, i) => i === 0 || c.date !== clocks[i - 1].c.date);
  const peaks = opts.showPeaks ? dailyPeaks(points) : [];
  const showNow = opts.showNow && now >= t0 && now <= t1;
  const bandTop = (i: number) => (i === UV_CATEGORIES.length - 1 ? yMax : UV_CATEGORIES[i + 1].from - 0.5);
  const bandBottom = (i: number) => (i === 0 ? 0 : UV_CATEGORIES[i].from - 0.5);

  const onMove = (e: React.MouseEvent<SVGRectElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    let best = 0;
    let bestD = Infinity;
    points.forEach((p, i) => {
      const d = Math.abs(x(p.time) - MARGIN.left - px);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    setHover(best);
  };

  const hp = hover !== null ? points[hover] : null;
  const hc = hp ? istanbulClock(hp.time) : null;
  const tipText =
    hp && hc
      ? `${hh(hc.hour)} · UV ${fmtUv(hp.uv)} (${uvCategory(hp.uv).label})${hp.clear !== null && hasClear ? ` · açık gökyüzü ${fmtUv(hp.clear)}` : ''}`
      : '';
  const tipW = tipText.length * 6.4 + 12;
  const tipX = hp ? Math.min(Math.max(x(hp.time) - tipW / 2, MARGIN.left), svgW - MARGIN.right - tipW) : 0;

  const summary = `${city}: saatlik UV tahmini. ${peaks.map((d) => `${dayLabel(d.date, today)} en yüksek ${fmtUv(d.point.uv)} saat ${hh(istanbulClock(d.point.time).hour)}`).join('; ')}`;

  return (
    <div style={{ width, height, padding: '4px 8px 0', color: textColor, boxSizing: 'border-box' }}>
      <div
        style={{
          height: headerH,
          fontSize: 14,
          fontWeight: 600,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        <span data-testid="uv-trend-title">{city}</span>{' '}
        <span style={{ fontWeight: 400, color: muted }}>· saatlik UV tahmini</span>
        {picked.multiple && opts.city.trim() === '' && (
          <span data-testid="uv-trend-multi" style={{ fontWeight: 400, color: muted, fontSize: 11 }}>
            {' '}
            (veride birden çok il var, ilk il gösteriliyor)
          </span>
        )}
      </div>
      <svg
        data-testid="uv-trend-svg"
        width={svgW}
        height={svgH}
        role="img"
        aria-label={summary}
        style={{ display: 'block' }}
        onMouseLeave={() => setHover(null)}
      >
        {opts.showBands &&
          UV_CATEGORIES.map((c, i) => (
            <rect
              key={c.key}
              data-testid={`uv-trend-band-${c.key}`}
              x={MARGIN.left}
              width={plotW}
              y={y(bandTop(i))}
              height={y(bandBottom(i)) - y(bandTop(i))}
              fill={c.color}
              fillOpacity={0.14}
            />
          ))}
        {UV_CATEGORIES.map((c) => (
          <g key={c.key}>
            <line
              x1={MARGIN.left}
              x2={MARGIN.left + plotW}
              y1={y(c.from)}
              y2={y(c.from)}
              stroke={grid}
              strokeWidth={1}
            />
            <text x={MARGIN.left - 6} y={y(c.from) + 4} fontSize={10} textAnchor="end" fill={muted}>
              {c.from}
            </text>
          </g>
        ))}
        {dayStarts.map(({ p, c }, i) => (
          <g key={c.date}>
            {i > 0 && (
              <line
                x1={x(p.time)}
                x2={x(p.time)}
                y1={MARGIN.top}
                y2={MARGIN.top + plotH}
                stroke={grid}
                strokeWidth={1}
                strokeDasharray="2 3"
              />
            )}
            <text x={x(p.time) + 3} y={svgH - 4} fontSize={11} fontWeight={600} fill={textColor}>
              {dayLabel(c.date, today)}
            </text>
          </g>
        ))}
        {ticks.map(({ p, c }) => (
          <text key={p.time} x={x(p.time)} y={svgH - 18} fontSize={10} textAnchor="middle" fill={muted}>
            {String(c.hour).padStart(2, '0')}
          </text>
        ))}
        <path d={area} fill={textColor} fillOpacity={0.08} />
        {hasClear && (
          <path
            data-testid="uv-trend-clear"
            d={clearPath}
            fill="none"
            stroke={muted}
            strokeWidth={1.5}
            strokeDasharray="4 3"
          />
        )}
        <path
          data-testid="uv-trend-line"
          d={line}
          fill="none"
          stroke={textColor}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        {pxPerHour >= 5 &&
          points.map((p) => (
            <circle
              key={p.time}
              cx={x(p.time)}
              cy={y(p.uv)}
              r={2.5}
              fill={uvCategory(p.uv).color}
              stroke={theme.colors.background.primary}
              strokeWidth={0.8}
            />
          ))}
        {showNow && (
          <g data-testid="uv-trend-now">
            <line x1={x(now)} x2={x(now)} y1={MARGIN.top} y2={MARGIN.top + plotH} stroke="#3b82f6" strokeWidth={1.5} />
            <text x={x(now) + 3} y={MARGIN.top + 10} fontSize={10} fill="#3b82f6">
              şimdi
            </text>
          </g>
        )}
        {peaks.map((d) => {
          const px = x(d.point.time);
          const anchor = px < MARGIN.left + 36 ? 'start' : px > svgW - MARGIN.right - 60 ? 'end' : 'middle';
          return (
            <g key={d.date} data-testid={`uv-trend-peak-${d.date}`}>
              <circle
                cx={px}
                cy={y(d.point.uv)}
                r={5}
                fill="none"
                stroke={uvCategory(d.point.uv).color}
                strokeWidth={2}
              />
              <text
                x={px}
                y={Math.max(MARGIN.top + 22, y(d.point.uv) - 9)}
                fontSize={11}
                fontWeight={600}
                textAnchor={anchor}
                fill={textColor}
              >
                {fmtUv(d.point.uv)} · {hh(istanbulClock(d.point.time).hour)}
              </text>
            </g>
          );
        })}
        {hp && (
          <g data-testid="uv-trend-tooltip" pointerEvents="none">
            <line
              x1={x(hp.time)}
              x2={x(hp.time)}
              y1={MARGIN.top}
              y2={MARGIN.top + plotH}
              stroke={muted}
              strokeWidth={1}
            />
            <circle
              cx={x(hp.time)}
              cy={y(hp.uv)}
              r={4}
              fill={uvCategory(hp.uv).color}
              stroke={textColor}
              strokeWidth={1}
            />
            <rect
              x={tipX}
              y={MARGIN.top + plotH + 1 - plotH}
              width={tipW}
              height={20}
              rx={4}
              fill={theme.colors.background.secondary}
              stroke={grid}
            />
            <text x={tipX + 6} y={MARGIN.top + plotH + 15 - plotH} fontSize={11} fill={textColor}>
              {tipText}
            </text>
          </g>
        )}
        <rect x={MARGIN.left} y={MARGIN.top} width={plotW} height={plotH} fill="transparent" onMouseMove={onMove} />
      </svg>
      {footer}
    </div>
  );
};
