import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { AssistantBox } from './AssistantBox';

const mockGet = jest.fn();
jest.mock('@grafana/runtime', () => ({
  ...jest.requireActual('@grafana/runtime'),
  getDataSourceSrv: () => ({ get: mockGet }),
}));

const okResponse = {
  question: "Yarın 12-15 arası Antalya'da olacağım",
  status: 'ok',
  source: 'template',
  flagged: [],
  answer: 'Antalya, yarın 12:00–15:00 arası UV 3,1–4,0 (Orta). Bu bilgi tıbbi tavsiye değildir.',
  plan: { city: 'Antalya', plate: 7, dayOffset: 1, startHour: 12, endHour: 15, assumptions: [] },
};

describe('AssistantBox', () => {
  beforeEach(() => mockGet.mockReset());

  it('soruyu veri kaynağına gönderir, cevabı gösterir ve planı haritaya iletir', async () => {
    const askAssistant = jest.fn().mockResolvedValue(okResponse);
    mockGet.mockResolvedValue({ askAssistant });
    const onPlan = jest.fn();
    render(<AssistantBox datasourceUid="turkiye-uv" onPlan={onPlan} />);

    fireEvent.change(screen.getByLabelText('AI asistanına soru'), {
      target: { value: "Yarın 12-15 arası Antalya'da olacağım" },
    });
    fireEvent.click(screen.getByRole('button', { name: /Sor/ }));

    expect(await screen.findByText(/UV 3,1–4,0/)).toBeInTheDocument();
    expect(screen.getByText(/Antalya · yarın · 12:00–15:00/)).toBeInTheDocument();
    expect(screen.getByText('Veriden üretildi')).toBeInTheDocument();
    expect(mockGet).toHaveBeenCalledWith('turkiye-uv');
    expect(askAssistant).toHaveBeenCalledWith("Yarın 12-15 arası Antalya'da olacağım");
    expect(onPlan).toHaveBeenCalledWith(okResponse.plan);
  });

  it('örnek soruya tıklanınca direkt sorar', async () => {
    const askAssistant = jest.fn().mockResolvedValue(okResponse);
    mockGet.mockResolvedValue({ askAssistant });
    render(<AssistantBox datasourceUid="turkiye-uv" />);
    fireEvent.click(screen.getByText("Yarın 12-15 arası Antalya'da olacağım"));
    expect(await screen.findByTestId('uvmap-assistant-answer')).toBeInTheDocument();
    expect(askAssistant).toHaveBeenCalledTimes(1);
  });

  it('veri kaynağı asistanı desteklemiyorsa açıklama yazar', async () => {
    mockGet.mockResolvedValue({ query: jest.fn() });
    render(<AssistantBox datasourceUid="testdata" />);
    fireEvent.change(screen.getByLabelText('AI asistanına soru'), { target: { value: 'Bugün İzmir' } });
    fireEvent.click(screen.getByRole('button', { name: /Sor/ }));
    expect(await screen.findByText(/asistanını desteklemiyor/)).toBeInTheDocument();
  });

  it('hata olursa çökmeden mesaj gösterir', async () => {
    mockGet.mockRejectedValue(new Error('bağlantı yok'));
    render(<AssistantBox datasourceUid="turkiye-uv" />);
    fireEvent.change(screen.getByLabelText('AI asistanına soru'), { target: { value: 'Bugün İzmir' } });
    fireEvent.click(screen.getByRole('button', { name: /Sor/ }));
    expect(await screen.findByText(/Asistana ulaşılamadı: bağlantı yok/)).toBeInTheDocument();
  });

  it('AI sayı uydurduysa hangi sayıların yakalandığını gösterir', async () => {
    const askAssistant = jest.fn().mockResolvedValue({
      ...okResponse,
      flagged: ['7,5', '16:00'],
      llmNote: 'LLM metnindeki bazı sayılar veriyle eşleşmedi; güvenli metin gösterildi.',
    });
    mockGet.mockResolvedValue({ askAssistant });
    render(<AssistantBox datasourceUid="turkiye-uv" />);
    fireEvent.click(screen.getByText("Yarın 12-15 arası Antalya'da olacağım"));
    const flagged = await screen.findByTestId('uvmap-assistant-flagged');
    expect(flagged).toHaveTextContent('7,5, 16:00');
    expect(screen.getByText('Veriden üretildi')).toBeInTheDocument();
  });

  it('boş soru gönderilemez', () => {
    render(<AssistantBox datasourceUid="turkiye-uv" />);
    expect(screen.getByRole('button', { name: /Sor/ })).toBeDisabled();
  });
});
