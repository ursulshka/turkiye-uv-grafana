import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { FieldType, getDefaultTimeRange, LoadingState, toDataFrame } from '@grafana/data';
import { UvMapPanel } from './UvMapPanel';

function renderRelief() {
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
        displayMode: 'relief',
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
});
