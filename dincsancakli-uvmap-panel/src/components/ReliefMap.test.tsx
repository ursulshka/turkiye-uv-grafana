import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { FieldType, getDefaultTimeRange, LoadingState, toDataFrame } from '@grafana/data';
import { UvMapPanel } from './UvMapPanel';

// jsdom'da PointerEvent yok; fare koordinatları taşısın diye MouseEvent'ten türetiyoruz
if (typeof window.PointerEvent === 'undefined') {
  class PointerEventPolyfill extends MouseEvent {
    pointerId: number;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
    }
  }
  (window as any).PointerEvent = PointerEventPolyfill;
}

function renderRelief(displayMode: 'relief' | 'areas' = 'relief') {
  const frame = toDataFrame({
    fields: [
      { name: 'time', type: FieldType.time, values: [1, 1] },
      { name: 'city', type: FieldType.string, values: ['Bursa', 'Erzurum'] },
      { name: 'uv_index', type: FieldType.number, values: [4, 6] },
    ],
  });
  return render(
    <UvMapPanel
      {...({} as any)}
      id={1}
      data={{ series: [frame], state: LoadingState.Done, timeRange: getDefaultTimeRange() }}
      options={{
        displayMode,
        showLabels: false,
        showLegend: true,
        showAlerts: true,
        alertThreshold: 3,
        showAssistant: false,
      }}
      width={900}
      height={500}
      timeZone="Europe/Istanbul"
      timeRange={getDefaultTimeRange()}
    />
  );
}

describe('Kabartma görünümü', () => {
  it('2D | 3D düğmesiyle görünüm değişir', () => {
    renderRelief();
    expect(screen.getByTestId('uvmap-relief')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('2D'));
    expect(screen.queryByTestId('uvmap-relief')).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('3D'));
    expect(screen.getByTestId('uvmap-relief')).toBeInTheDocument();
    expect((screen.getByLabelText('3D') as HTMLInputElement).checked).toBe(true);
  });

  it('81 şehir merkezi ve il sınırları çizilir, isimler görünür', () => {
    renderRelief();
    expect(screen.getAllByTestId('relief-city')).toHaveLength(81);
    expect(screen.getByTestId('uvmap-relief').querySelectorAll('path')).toHaveLength(81);
    expect(screen.getByTestId('uvmap-developers')).toHaveTextContent('Zeliha Ece Sancaklı');
  });

  it('ilin üzerine gelince il bilgisi ve il merkezi rakımı yazar', () => {
    renderRelief();
    const path = screen.getByTestId('uvmap-relief').querySelector('path')!;
    fireEvent.mouseMove(path, { clientX: 10, clientY: 10 });
    expect(screen.getByTestId('uvmap-tooltip')).toHaveTextContent('İl merkezi rakımı');
  });

  it('yakınlaştırma düğmeleri çalışır', () => {
    renderRelief();
    fireEvent.click(screen.getByLabelText('Yakınlaştır'));
    expect(screen.getByText('1.6×')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Tüm Türkiye'));
    expect(screen.queryByText('1.6×')).not.toBeInTheDocument();
  });

  it('ile tıklayınca il kartı açılır, diğer iller kararır; × ile tüm Türkiye', () => {
    renderRelief();
    const map = screen.getByTestId('uvmap-relief');
    const bursa = map.querySelector('path[data-plate="16"]')!;
    fireEvent.pointerDown(bursa, { button: 0, clientX: 50, clientY: 50 });
    fireEvent.pointerUp(bursa, { clientX: 50, clientY: 50 });
    expect(screen.getByTestId('uvmap-focus')).toHaveTextContent('Bursa');
    expect(screen.getByTestId('uvmap-focus')).toHaveTextContent('UV 4.0');
    expect(screen.getByTestId('relief-focused')).toBe(bursa);
    expect(map.querySelector('path[data-plate="25"]')!.getAttribute('fill')).not.toBe('transparent');
    fireEvent.click(screen.getByLabelText('Tüm Türkiye', { selector: '[data-testid="uvmap-focus"] *' }));
    expect(screen.queryByTestId('uvmap-focus')).not.toBeInTheDocument();
    expect(map.querySelector('path[data-plate="25"]')!.getAttribute('fill')).toBe('transparent');
  });

  it('sürükleme tıklama sayılmaz', () => {
    renderRelief();
    const bursa = screen.getByTestId('uvmap-relief').querySelector('path[data-plate="16"]')!;
    fireEvent.pointerDown(bursa, { button: 0, clientX: 50, clientY: 50 });
    fireEvent.pointerMove(bursa, { clientX: 90, clientY: 70 });
    fireEvent.pointerUp(bursa, { clientX: 90, clientY: 70 });
    expect(screen.queryByTestId('uvmap-focus')).not.toBeInTheDocument();
  });

  it('2D haritada da ile tıklayınca yakınlaşır, boşluğa tıklayınca döner', () => {
    renderRelief('areas');
    const zoom = screen.getByTestId('uvmap-flat-zoom');
    expect(zoom.style.transform).toContain('scale(1)');
    const paths = zoom.querySelectorAll('path');
    fireEvent.click(paths[24]); // Erzurum (plaka 25)
    expect(screen.getByTestId('uvmap-focus')).toHaveTextContent('Erzurum');
    expect(screen.getByTestId('flat-focused')).toBe(paths[24]);
    expect(zoom.style.transform).not.toContain('scale(1)');
    fireEvent.click(zoom.closest('svg')!);
    expect(screen.queryByTestId('uvmap-focus')).not.toBeInTheDocument();
  });

  it('WebSocket ile gelen canlı değerler haritayı günceller; oynat/kaydırıcıya dokununca tahmine geçilir', () => {
    const sockets: any[] = [];
    class FakeServer {
      onopen: any;
      onmessage: any;
      onclose: any;
      constructor() {
        sockets.push(this);
      }
      close() {}
    }
    const original = global.WebSocket;
    (global as any).WebSocket = FakeServer;
    try {
      renderRelief();
      expect(screen.getByTestId('uvmap-live')).toHaveAttribute('data-status', 'connecting');
      act(() => sockets[0].onopen());
      act(() =>
        sockets[0].onmessage({
          data: JSON.stringify({
            type: 'uv',
            seq: 5,
            time: '2026-12-20T12:15',
            fetchedAt: '2026-12-20T09:15:00Z',
            values: [{ plate: 16, uv: 7.2 }],
          }),
        })
      );
      expect(screen.getByTestId('uvmap-time')).toHaveTextContent('Canlı · 12:15');
      expect(screen.getByTestId('uvmap-live')).toHaveTextContent('WebSocket · #5');
      expect(screen.getByTestId('uvmap-alert')).toHaveTextContent('Bursa 7 (7.2)');
      // DSÖ yuvarlaması: 2.9 listede "3" olarak, ölçülen değer parantezde
      act(() =>
        sockets[0].onmessage({
          data: JSON.stringify({
            type: 'uv',
            seq: 6,
            time: '2026-12-20T12:30',
            fetchedAt: '2026-12-20T09:30:00Z',
            values: [{ plate: 36, uv: 2.9 }],
          }),
        })
      );
      expect(screen.getByTestId('uvmap-alert')).toHaveTextContent('UV indeksi 3 ve üstü: Kars 3 (2.9)');
      fireEvent.click(screen.getByLabelText('Saatleri oynat'));
      expect(screen.getByTestId('uvmap-time')).not.toHaveTextContent('Canlı');
      expect(screen.getByTestId('uvmap-alert')).toHaveTextContent('Erzurum 6');
      fireEvent.click(screen.getByText('Canlı'));
      expect(screen.getByTestId('uvmap-time')).toHaveTextContent('Canlı · 12:30');
    } finally {
      (global as any).WebSocket = original;
    }
  });
});
