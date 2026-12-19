import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { FieldType, LoadingState, PanelProps, toDataFrame } from '@grafana/data';
import { UvTrendPanel } from './UvTrendPanel';
import { DEFAULT_OPTIONS, UvTrendOptions } from '../types';

// 2026-12-14 00:00 Istanbul
const T0 = Date.UTC(2026, 11, 13, 21);

function frame(city: string, plate: number) {
  const uv = Array.from({ length: 48 }, (_, i) => {
    const h = i % 24;
    return Math.max(0, Math.round((4.5 - Math.abs(h - 12) * 0.75) * 10) / 10);
  });
  return toDataFrame({
    name: 'uv_hourly',
    fields: [
      { name: 'time', type: FieldType.time, values: uv.map((_, i) => T0 + i * 3600_000) },
      { name: 'city', type: FieldType.string, values: uv.map(() => city) },
      { name: 'plate', type: FieldType.number, values: uv.map(() => plate) },
      { name: 'uv_index', type: FieldType.number, values: uv },
      { name: 'uv_clear_sky', type: FieldType.number, values: uv.map((v) => v + 1) },
    ],
  });
}

function props(
  frames: Array<ReturnType<typeof frame>>,
  options: Partial<UvTrendOptions> = {}
): PanelProps<UvTrendOptions> {
  return {
    data: { series: frames, state: LoadingState.Done, timeRange: {} as never },
    options: { ...DEFAULT_OPTIONS, ...options },
    width: 600,
    height: 320,
  } as unknown as PanelProps<UvTrendOptions>;
}

describe('UvTrendPanel', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(Date.UTC(2026, 11, 14, 9, 30)); // 12:30 Istanbul on day 1
  });
  afterEach(() => jest.useRealTimers());

  it('shows both names and the province title', () => {
    render(<UvTrendPanel {...props([frame('Antalya', 7)])} />);
    expect(screen.getByTestId('uv-trend-names').textContent).toContain('İlkim Dinç & Zeliha Ece Sancaklı');
    expect(screen.getByTestId('uv-trend-title').textContent).toBe('Antalya');
  });

  it('draws the line, the five WHO bands, the now line and one peak per day with its hour', () => {
    render(<UvTrendPanel {...props([frame('Antalya', 7)])} />);
    expect(screen.getByTestId('uv-trend-line')).toBeTruthy();
    for (const k of ['low', 'moderate', 'high', 'veryHigh', 'extreme']) {
      expect(screen.getByTestId(`uv-trend-band-${k}`)).toBeTruthy();
    }
    expect(screen.getByTestId('uv-trend-now')).toBeTruthy();
    expect(screen.getByTestId('uv-trend-peak-2026-12-14').textContent).toBe('4,5 · 12:00');
    expect(screen.getByTestId('uv-trend-peak-2026-12-15').textContent).toBe('4,5 · 12:00');
  });

  it('can switch the extras off', () => {
    render(
      <UvTrendPanel
        {...props([frame('Antalya', 7)], { showBands: false, showNow: false, showPeaks: false, showClearSky: false })}
      />
    );
    expect(screen.queryByTestId('uv-trend-band-low')).toBeNull();
    expect(screen.queryByTestId('uv-trend-now')).toBeNull();
    expect(screen.queryByTestId('uv-trend-peak-2026-12-14')).toBeNull();
    expect(screen.queryByTestId('uv-trend-clear')).toBeNull();
  });

  it('chooses the province from the option and tells when several are present', () => {
    const frames = [frame('Antalya', 7), frame('Ankara', 6)];
    const { rerender } = render(<UvTrendPanel {...props(frames)} />);
    expect(screen.getByTestId('uv-trend-title').textContent).toBe('Ankara');
    expect(screen.getByTestId('uv-trend-multi')).toBeTruthy();
    rerender(<UvTrendPanel {...props(frames, { city: 'antalya' })} />);
    expect(screen.getByTestId('uv-trend-title').textContent).toBe('Antalya');
    expect(screen.queryByTestId('uv-trend-multi')).toBeNull();
  });

  it('explains an empty result or an unknown province instead of drawing something', () => {
    const { rerender } = render(<UvTrendPanel {...props([])} />);
    expect(screen.getByTestId('uv-trend-empty').textContent).toContain('Veri yok');
    rerender(<UvTrendPanel {...props([frame('Antalya', 7)], { city: 'Atlantis' })} />);
    expect(screen.getByTestId('uv-trend-empty').textContent).toContain('Atlantis');
  });

  it('shows the data source error or a loading note instead of a generic "no data"', () => {
    const p = props([]);
    const { rerender } = render(
      <UvTrendPanel
        {...p}
        data={{ ...p.data, state: LoadingState.Error, errors: [{ message: "Open-Meteo'ya ulaşılamadı" }] }}
      />
    );
    expect(screen.getByTestId('uv-trend-empty').textContent).toBe("Veri alınamadı: Open-Meteo'ya ulaşılamadı");
    rerender(<UvTrendPanel {...p} data={{ ...p.data, state: LoadingState.Loading }} />);
    expect(screen.getByTestId('uv-trend-empty').textContent).toBe('Yükleniyor…');
  });

  it('hover shows the hour, the value and the WHO category', () => {
    render(<UvTrendPanel {...props([frame('Antalya', 7)])} />);
    const svg = screen.getByTestId('uv-trend-svg');
    const overlay = svg.querySelector('rect[fill="transparent"]') as SVGRectElement;
    overlay.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      right: 0,
      bottom: 0,
      width: 0,
      height: 0,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    // plot spans x = 34..(600-16-14)=570 wide for 47 hours; hour 12 is at 34 + 12/47*536
    fireEvent.mouseMove(overlay, { clientX: (12 / 47) * 536 });
    expect(screen.getByTestId('uv-trend-tooltip').textContent).toContain('12:00 · UV 4,5 (Orta)');
  });
});
