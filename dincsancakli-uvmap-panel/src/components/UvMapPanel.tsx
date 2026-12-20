import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { dateTimeFormat, GrafanaTheme2, PanelProps } from '@grafana/data';
import { css } from '@emotion/css';
import { Button, IconButton, RadioButtonGroup, Tooltip, useStyles2, useTheme2 } from '@grafana/ui';
import { COURSE, DEFAULT_LIVE_URL, DEVELOPERS, UvMapOptions } from '../types';
import { liveClock, useLiveUv } from '../live';
import { AssistantPlan, DEFAULT_ASSISTANT_UID, planStartTime } from '../assistant';
import { AssistantBox } from './AssistantBox';
import { PointInfo, ReliefMap } from './ReliefMap';
import { CITY_ELEVATION } from '../data/relief';
import { fitProvince } from '../focus';
import { MAP_HEIGHT, MAP_WIDTH, PROVINCES, Province } from '../data/provinces';
import {
  citiesOverThreshold,
  emptyStateMessage,
  defaultTimeIndex,
  framesToRecords,
  normalizeName,
  uniqueTimes,
  uvCategory,
  UV_CATEGORIES,
  whoAdvice,
} from '../uv';

interface Props extends PanelProps<UvMapOptions> {}

// İl adından plakaya hızlı arama tablosu ("istanbul" -> 34)
const PLATE_BY_NAME = new Map(PROVINCES.map((p) => [normalizeName(p.name), p.plate]));
const NAME_BY_PLATE = new Map(PROVINCES.map((p) => [p.plate, p.name]));
// Uyarı kartında en fazla kaç il adı yazılsın (gerisi "+N il daha")
const MAX_ALERT_NAMES = 6;

interface Hover {
  province: Province;
  /** Kabartma görünümünde farenin altındaki noktanın rakımı ve tahmini UV'si */
  point?: PointInfo;
  x: number;
  y: number;
}

const PROVINCE_BY_PLATE = new Map(PROVINCES.map((p) => [p.plate, p]));
const fmtM = (m: number) => `${m.toLocaleString('tr-TR')} m`;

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
  // Dashboard her yenilendiğinde (ör. 15 dakikada bir) sorgunun çalıştığı an "şimdi" kabul edilir.
  // Böylece kullanıcı elle saat seçmediyse harita kendiliğinden güncel saate kayar.
  const queriedAt = data.request?.startTime ?? openedAt;
  const updatedAt = data.request?.endTime ?? data.request?.startTime;
  const fallbackIndex = useMemo(() => defaultTimeIndex(times, records, queriedAt), [times, records, queriedAt]);
  const nowInRange = times.length > 0 && queriedAt >= times[0] && queriedAt <= times[times.length - 1];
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

  // Canlı veri: uv-live-server'dan WebSocket ile gelen anlık UV. Kullanıcı saat seçmedikçe harita canlı değeri gösterir;
  // kaydırıcıya ya da oynata dokununca tahmine geçer, "Canlı" düğmesi geri getirir.
  const liveUrl = options.liveUrl || DEFAULT_LIVE_URL;
  const live = useLiveUv(liveUrl, options.liveEnabled ?? true);
  const [followLive, setFollowLive] = useState(true);
  const liveSnapshot = live.status === 'open' ? live.snapshot : null;
  const showingLive = followLive && liveSnapshot !== null;
  const leaveLive = () => setFollowLive(false);

  // 3) Seçili saatte her ilin UV değeri: plaka -> UV
  const uvByPlate = useMemo(() => {
    if (showingLive) {
      return liveSnapshot.values;
    }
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
  }, [records, currentTime, showingLive, liveSnapshot]);

  // 4) Uyarı eşiğini aşan iller (en yüksek UV'den başlayarak)
  const threshold = options.alertThreshold ?? 3;
  const alerts = useMemo(() => citiesOverThreshold(uvByPlate, NAME_BY_PLATE, threshold), [uvByPlate, threshold]);
  const alertPlates = useMemo(() => new Set(alerts.map((a) => a.plate)), [alerts]);
  const showAlerts = options.showAlerts ?? true;

  // 5) AI asistanı: cevaptaki il haritada işaretlenir, harita plandaki saate gider
  const assistantUid = data.request?.targets?.[0]?.datasource?.uid ?? DEFAULT_ASSISTANT_UID;
  const [highlightPlate, setHighlightPlate] = useState<number | null>(null);
  // 6) İle tıklayınca harita o ile yakınlaşır (asistanın cevabındaki il de)
  const [focusPlate, setFocusPlate] = useState<number | null>(null);
  const onPlan = (plan: AssistantPlan) => {
    setHighlightPlate(plan.plate);
    setFocusPlate(plan.plate);
    const target = planStartTime(plan, Date.now());
    if (times.includes(target)) {
      setPlaying(false);
      leaveLive();
      setPickedTime(target);
    }
  };

  const [hover, setHover] = useState<Hover | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const onMove = (p: Province) => (e: React.MouseEvent) => {
    const box = wrapperRef.current?.getBoundingClientRect();
    setHover({
      province: p,
      x: e.clientX - (box?.left ?? 0),
      y: e.clientY - (box?.top ?? 0) + (wrapperRef.current?.scrollTop ?? 0),
    });
  };
  const onReliefHover = useCallback((plate: number, e: React.MouseEvent, point?: PointInfo) => {
    const box = wrapperRef.current?.getBoundingClientRect();
    const province = PROVINCE_BY_PLATE.get(plate);
    if (province) {
      setHover({
        province,
        point,
        x: e.clientX - (box?.left ?? 0),
        y: e.clientY - (box?.top ?? 0) + (wrapperRef.current?.scrollTop ?? 0),
      });
    }
  }, []);
  const onReliefLeave = useCallback(() => setHover(null), []);
  // Görünüm: panel ayarındaki değer varsayılandır; haritanın üstündeki 2D | 3D düğmesi bunu anında değiştirir
  const [viewOverride, setViewOverride] = useState<'flat' | 'relief' | null>(null);
  const relief = viewOverride !== null ? viewOverride === 'relief' : options.displayMode === 'relief';

  const hasData = times.length > 0;
  const noValueFill = theme.colors.background.secondary;
  const showAreas = options.displayMode !== 'points';
  const showPoints = options.displayMode !== 'areas';

  // Panel boyutuna göre nokta ve yazı büyüklüğü (küçük panelde de okunur kalsın)
  const scale = MAP_WIDTH / Math.max(200, width);
  const pointR = Math.max(3.5, 6 * scale * 0.9);
  const fontSize = Math.max(6, 9 * scale * 0.9);

  const hoverUv = hover ? uvByPlate.get(hover.province.plate) : undefined;

  // 2D haritada yakınlaşma: seçili ilin ortası görünümün ortasına gelir
  const flatFit = focusPlate !== null ? fitProvince(focusPlate) : null;
  const flatK = flatFit?.k ?? 1;
  const flatTransform = flatFit
    ? `translate(${MAP_WIDTH / 2 - flatFit.cx * flatK}px, ${MAP_HEIGHT / 2 + 12 - flatFit.cy * flatK}px) scale(${flatK})`
    : 'translate(0px, 0px) scale(1)';
  const focusProvince = focusPlate !== null ? PROVINCE_BY_PLATE.get(focusPlate) : undefined;
  const focusUv = focusPlate !== null ? uvByPlate.get(focusPlate) : undefined;
  const pick = (plate: number) => (e: React.MouseEvent) => {
    e.stopPropagation();
    setFocusPlate(plate);
  };

  return (
    <div ref={wrapperRef} className={styles.wrapper} style={{ width, height }} data-testid="uvmap-panel">
      {/* Üst çubuk: saat bilgisi ve zaman kaydırıcısı */}
      <div className={styles.toolbar}>
        {hasData ? (
          <>
            <IconButton
              name={playing ? 'pause' : 'play'}
              tooltip={playing ? 'Durdur' : 'Saatleri oynat'}
              onClick={() => {
                leaveLive();
                setPlaying((p) => !p);
              }}
            />
            <span className={styles.timeLabel} data-testid="uvmap-time">
              {showingLive
                ? `Canlı · ${liveClock(liveSnapshot.time)}`
                : dateTimeFormat(currentTime, { format: 'DD.MM.YYYY HH:mm', timeZone })}
            </span>
            <input
              className={styles.slider}
              type="range"
              min={0}
              max={Math.max(0, times.length - 1)}
              value={Math.min(timeIndex, times.length - 1)}
              onChange={(e) => {
                setPlaying(false);
                leaveLive();
                setPickedTime(times[Number(e.target.value)]);
              }}
              aria-label="Zaman kaydırıcısı"
            />
            {nowInRange && timeIndex !== fallbackIndex && !(liveSnapshot && !showingLive) && (
              <Button
                size="sm"
                variant="secondary"
                fill="text"
                className={styles.noShrink}
                onClick={() => {
                  setPlaying(false);
                  setPickedTime(null);
                  setFollowLive(true);
                }}
                tooltip="Güncel saate dön"
              >
                Şimdi
              </Button>
            )}
            {liveSnapshot && !showingLive && (
              <Button
                size="sm"
                variant="secondary"
                fill="text"
                icon="circle-mono"
                className={`${styles.noShrink} ${styles.liveOn}`}
                onClick={() => {
                  setPlaying(false);
                  setPickedTime(null);
                  setFollowLive(true);
                }}
                tooltip="Sunucudan gelen anlık UV değerlerine dön"
              >
                Canlı
              </Button>
            )}
            {(options.liveEnabled ?? true) && (
              <Tooltip
                content={
                  live.status === 'open'
                    ? `WebSocket bağlı: ${liveUrl} · ${live.received} mesaj alındı` +
                      (live.receivedAt
                        ? ` · son mesaj ${dateTimeFormat(live.receivedAt, { format: 'HH:mm:ss', timeZone })}`
                        : '') +
                      (live.snapshot ? ` · Open-Meteo anlık değer zamanı ${liveClock(live.snapshot.time)}` : '') +
                      (live.error ? ` · ${live.error}` : '')
                    : `Canlı veri sunucusuna (${liveUrl}) bağlanılamadı; harita Open-Meteo tahminini gösteriyor. ` +
                      'Sunucuyu başlatmak için depo kökünde: docker compose up -d'
                }
              >
                <span
                  className={`${styles.liveChip} ${styles.noShrink}`}
                  data-testid="uvmap-live"
                  data-status={live.status}
                >
                  <span
                    className={styles.liveDot}
                    style={{
                      background:
                        live.status !== 'open'
                          ? theme.colors.text.disabled
                          : live.error
                            ? theme.colors.warning.main
                            : theme.colors.success.main,
                    }}
                  />
                  {live.status === 'open'
                    ? live.snapshot
                      ? `WebSocket · #${live.snapshot.seq}`
                      : 'WebSocket · bekleniyor'
                    : live.status === 'connecting'
                      ? 'WebSocket · bağlanıyor'
                      : 'WebSocket · bağlı değil'}
                </span>
              </Tooltip>
            )}
            {updatedAt !== undefined && !showingLive && (
              <span className={`${styles.muted} ${styles.noShrink}`} data-testid="uvmap-updated">
                Güncellendi {dateTimeFormat(updatedAt, { format: 'HH:mm', timeZone })}
              </span>
            )}
          </>
        ) : (
          <span className={styles.noData} data-testid="uvmap-nodata">
            {emptyStateMessage(data.state, data.errors)}
          </span>
        )}
        <span className={styles.noShrink} data-testid="uvmap-view-toggle">
          <RadioButtonGroup
            size="sm"
            options={[
              { label: '2D', value: 'flat', description: 'Düz harita' },
              { label: '3D', value: 'relief', description: 'Kabartma: rakım + UV' },
            ]}
            value={relief ? 'relief' : 'flat'}
            onChange={(v) => setViewOverride(v === 'relief' ? 'relief' : 'flat')}
          />
        </span>
      </div>

      {/* Uyarı kartı: seçili saatte eşiği aşan iller ve DSÖ'nün genel önerisi */}
      {hasData && showAlerts && (
        <div
          className={styles.alertCard}
          style={{ borderLeftColor: alerts.length ? uvCategory(alerts[0].uv).color : theme.colors.success.main }}
          data-testid="uvmap-alert"
        >
          {alerts.length > 0 ? (
            <>
              <div>
                ⚠️{' '}
                <strong>
                  {alerts.length} ilde UV indeksi {threshold} ve üstü
                </strong>
                {': '}
                {alerts.slice(0, MAX_ALERT_NAMES).map((a, i) => (
                  <span key={a.plate}>
                    {i > 0 && ' · '}
                    {/* DSÖ indeksi tam sayıdır (2.9 -> 3); ölçülen ondalıklı değer parantez içinde */}
                    {a.name} <strong>{Math.round(a.uv)}</strong>
                    {a.uv.toFixed(1) !== Math.round(a.uv).toFixed(1) && (
                      <span className={styles.muted}> ({a.uv.toFixed(1)})</span>
                    )}
                  </span>
                ))}
                {alerts.length > MAX_ALERT_NAMES && (
                  <span className={styles.muted}> · +{alerts.length - MAX_ALERT_NAMES} il daha</span>
                )}
              </div>
              <div className={styles.muted}>
                DSÖ önerisi: {whoAdvice(alerts[0].uv)} <em>Genel bilgilendirmedir, tıbbi tavsiye değildir.</em>
              </div>
            </>
          ) : (
            <div>✓ Bu saatte UV değeri {threshold} ve üstü olan il yok.</div>
          )}
        </div>
      )}

      {/* Harita: kabartma (3D) ya da düz */}
      <div className={styles.mapArea}>
        {relief ? (
          <ReliefMap
            theme={theme}
            uvByPlate={uvByPlate}
            alertPlates={showAlerts ? alertPlates : new Set<number>()}
            highlightPlate={highlightPlate}
            showLabels={options.showLabels}
            focusPlate={focusPlate}
            onFocus={setFocusPlate}
            onHover={onReliefHover}
            onLeave={onReliefLeave}
          />
        ) : (
          <svg
            className={styles.map}
            viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
            preserveAspectRatio="xMidYMid meet"
            onMouseLeave={() => setHover(null)}
            onClick={() => setFocusPlate(null)}
          >
            <g className={styles.zoomLayer} style={{ transform: flatTransform }} data-testid="uvmap-flat-zoom">
              <g>
                {PROVINCES.map((p) => {
                  const uv = uvByPlate.get(p.plate);
                  const fill = showAreas && uv !== undefined ? uvCategory(uv).color : noValueFill;
                  const focused = focusPlate === p.plate;
                  const dimmed = focusPlate !== null && !focused;
                  return (
                    <path
                      key={p.plate}
                      d={p.d}
                      fill={fill}
                      fillOpacity={(showAreas && uv !== undefined ? 0.75 : 1) * (dimmed ? 0.45 : 1)}
                      stroke={focused ? theme.colors.text.primary : theme.colors.background.primary}
                      strokeWidth={focused ? 2.2 : 0.8}
                      vectorEffect="non-scaling-stroke"
                      onMouseMove={onMove(p)}
                      onClick={pick(p.plate)}
                      data-testid={focused ? 'flat-focused' : undefined}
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
                        r={pointR / Math.sqrt(flatK)}
                        fill={uv !== undefined ? uvCategory(uv).color : noValueFill}
                        stroke={theme.colors.text.primary}
                        strokeOpacity={alertPlates.has(p.plate) ? 1 : 0.6}
                        strokeWidth={alertPlates.has(p.plate) ? 2 : 0.8}
                        vectorEffect="non-scaling-stroke"
                        onMouseMove={onMove(p)}
                        onClick={pick(p.plate)}
                      />
                    );
                  })}
                </g>
              )}
              {highlightPlate !== null && (
                <g pointerEvents="none" data-testid="uvmap-highlight">
                  {PROVINCES.filter((p) => p.plate === highlightPlate).map((p) => (
                    <g key={p.plate}>
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={(pointR + 5) / Math.sqrt(flatK)}
                        fill="none"
                        stroke={theme.colors.primary.main}
                        strokeWidth={3}
                        vectorEffect="non-scaling-stroke"
                      />
                      {!options.showLabels && (
                        <text
                          x={p.x}
                          y={p.y - (pointR + 8) / Math.sqrt(flatK)}
                          fontSize={(fontSize * 1.3) / Math.sqrt(flatK)}
                          fontWeight="bold"
                          textAnchor="middle"
                          fill={theme.colors.text.primary}
                          stroke={theme.colors.background.primary}
                          strokeWidth={3 / Math.sqrt(flatK)}
                          paintOrder="stroke"
                        >
                          {p.name}
                        </text>
                      )}
                    </g>
                  ))}
                </g>
              )}
              {(options.showLabels || flatK >= 2) && (
                <g pointerEvents="none">
                  {PROVINCES.map((p) => (
                    <text
                      key={p.plate}
                      x={p.x}
                      y={p.y - (pointR + 2) / Math.sqrt(flatK)}
                      fontSize={fontSize / Math.sqrt(flatK)}
                      textAnchor="middle"
                      fill={theme.colors.text.primary}
                    >
                      {p.name}
                    </text>
                  ))}
                </g>
              )}
            </g>
          </svg>
        )}

        {/* Seçili il kartı: tıklanan ilin adı ve UV'si, × ile tüm Türkiye'ye dönülür */}
        {focusProvince && (
          <div className={styles.focusCard} data-testid="uvmap-focus">
            <span>
              📍 <strong>{focusProvince.name}</strong>
            </span>
            {focusUv !== undefined ? (
              <span>
                UV <strong>{focusUv.toFixed(1)}</strong>{' '}
                <span className={styles.chip} style={{ background: uvCategory(focusUv).color }} />{' '}
                {uvCategory(focusUv).label}
              </span>
            ) : (
              <span className={styles.muted}>veri yok</span>
            )}
            {CITY_ELEVATION[focusProvince.plate] !== undefined && (
              <span className={styles.muted}>merkez {fmtM(CITY_ELEVATION[focusProvince.plate])}</span>
            )}
            <IconButton name="times" size="sm" tooltip="Tüm Türkiye" onClick={() => setFocusPlate(null)} />
          </div>
        )}
      </div>

      {/* Fareyle üzerine gelince açılan bilgi kutusu */}
      {hover && (
        <div
          className={styles.tooltip}
          style={{ left: Math.min(hover.x + 12, width - 170), top: Math.max(0, hover.y - 10) }}
          data-testid="uvmap-tooltip"
        >
          <>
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
            {CITY_ELEVATION[hover.province.plate] !== undefined && (
              <div className={styles.muted}>İl merkezi rakımı: {fmtM(CITY_ELEVATION[hover.province.plate])}</div>
            )}
            {hover.point && (
              <div className={styles.pointInfo} data-testid="uvmap-point-info">
                Bu nokta: rakım ~{fmtM(hover.point.elevation)} · tahmini UV <strong>{hover.point.uv.toFixed(1)}</strong>{' '}
                <span className={styles.chip} style={{ background: uvCategory(hover.point.uv).color }} />{' '}
                {uvCategory(hover.point.uv).label}
                <div className={styles.muted}>{"Tahmin: il verisi + DSÖ rakım kuralı (her 1000 m'de ~%10–12)"}</div>
              </div>
            )}
          </>
        </div>
      )}

      {/* AI asistanı: "Şu saatlerde dışarı çıkacağım" */}
      {(options.showAssistant ?? true) && <AssistantBox datasourceUid={assistantUid} onPlan={onPlan} />}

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
          <span className={styles.muted}>
            Harita: Natural Earth · UV kategorileri: DSÖ
            {relief &&
              ' · Arazi: AWS Terrain Tiles (SRTM, EU-DEM vb.) · Göl ve nehir: Natural Earth · Renkler tahminidir'}
          </span>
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
    /* Panel çok küçükse (ör. panel düzenleme ekranı) içerik kaydırılır; harita hiçbir zaman sıfır yüksekliğe inmez */
    overflow-x: hidden;
    overflow-y: auto;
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
  alertCard: css`
    margin: ${theme.spacing(0.5, 0)};
    padding: ${theme.spacing(0.5, 1)};
    border-left: 4px solid;
    border-radius: ${theme.shape.radius.default};
    background: ${theme.colors.background.secondary};
    line-height: 1.5;
  `,
  liveChip: css`
    display: inline-flex;
    align-items: center;
    gap: ${theme.spacing(0.5)};
    font-size: ${theme.typography.bodySmall.fontSize};
    color: ${theme.colors.text.secondary};
    cursor: default;
  `,
  liveDot: css`
    width: 8px;
    height: 8px;
    border-radius: 50%;
  `,
  liveOn: css`
    color: ${theme.colors.success.text};
  `,
  mapArea: css`
    position: relative;
    flex: 1 0 auto;
    min-height: 220px;
    display: flex;
    flex-direction: column;
  `,
  map: css`
    flex: 1;
    min-height: 0;
    width: 100%;
  `,
  zoomLayer: css`
    transform-origin: 0 0;
    transition: transform 650ms cubic-bezier(0.2, 0.8, 0.2, 1);
  `,
  focusCard: css`
    position: absolute;
    top: 6px;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: ${theme.spacing(1)};
    padding: ${theme.spacing(0.25, 0.5, 0.25, 1)};
    background: ${theme.colors.background.primary};
    border: 1px solid ${theme.colors.border.medium};
    border-radius: ${theme.shape.radius.pill};
    box-shadow: ${theme.shadows.z2};
    white-space: nowrap;
    z-index: 1;
  `,
  province: css`
    cursor: pointer;
    transition:
      fill 0.4s ease,
      fill-opacity 0.4s ease;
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
  noShrink: css`
    flex-shrink: 0;
    white-space: nowrap;
  `,
  pointInfo: css`
    margin-top: ${theme.spacing(0.5)};
    padding-top: ${theme.spacing(0.5)};
    border-top: 1px solid ${theme.colors.border.weak};
  `,
  muted: css`
    color: ${theme.colors.text.secondary};
  `,
});
