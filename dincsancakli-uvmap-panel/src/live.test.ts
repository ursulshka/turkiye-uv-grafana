import { act, renderHook } from '@testing-library/react';
import { liveClock, parseLiveMessage, useLiveUv } from './live';

/** Sunucuyu taklit eden küçük WebSocket sınıfı: testte mesajları biz göndeririz. */
class FakeServerSocket {
  static instances: FakeServerSocket[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  closed = false;
  constructor(public url: string) {
    FakeServerSocket.instances.push(this);
  }
  close() {
    this.closed = true;
  }
  open() {
    this.onopen?.();
  }
  push(msg: unknown) {
    this.onmessage?.({ data: JSON.stringify(msg) });
  }
  drop() {
    this.onclose?.();
  }
}
const WS = FakeServerSocket as unknown as typeof WebSocket;
const uvMsg = (seq: number, values: Array<{ plate: number; uv: unknown }>) => ({
  type: 'uv',
  source: 'open-meteo',
  seq,
  time: '2026-12-20T12:15',
  fetchedAt: '2026-12-20T09:15:30.000Z',
  values,
});

describe('Canlı veri mesajı', () => {
  it('UV mesajını il -> değer haritasına çevirir, geçersizleri atlar', () => {
    const m = parseLiveMessage(
      JSON.stringify(
        uvMsg(3, [
          { plate: 7, uv: 5.4 },
          { plate: 99, uv: 2 },
          { plate: 6, uv: 'x' },
          { plate: 16, uv: -1 },
          { plate: 34, uv: 0 },
        ])
      )
    );
    expect(m.kind).toBe('uv');
    if (m.kind === 'uv') {
      expect([...m.snapshot.values]).toEqual([
        [7, 5.4],
        [34, 0],
      ]);
      expect(m.snapshot.seq).toBe(3);
      expect(m.snapshot.fetchedAt).toBe(Date.parse('2026-12-20T09:15:30.000Z'));
    }
  });

  it('hata, selam ve bozuk mesajlar veri sayılmaz', () => {
    expect(parseLiveMessage('{"type":"error","message":"Open-Meteo HTTP 429"}')).toEqual({
      kind: 'error',
      message: 'Open-Meteo HTTP 429',
    });
    expect(parseLiveMessage('{"type":"hello"}').kind).toBe('other');
    expect(parseLiveMessage('bozuk').kind).toBe('other');
    expect(parseLiveMessage(JSON.stringify(uvMsg(1, [{ plate: 1, uv: null }]))).kind).toBe('other');
  });

  it('saat etiketi', () => {
    expect(liveClock('2026-12-20T12:15')).toBe('12:15');
  });
});

describe('useLiveUv', () => {
  beforeEach(() => {
    FakeServerSocket.instances = [];
    jest.useFakeTimers();
  });
  afterEach(() => jest.useRealTimers());

  it('bağlanır, gelen her mesajda değerleri günceller', () => {
    const { result } = renderHook(() => useLiveUv('ws://test:8765', true, WS));
    const sock = FakeServerSocket.instances[0];
    expect(sock.url).toBe('ws://test:8765');
    expect(result.current.status).toBe('connecting');
    act(() => sock.open());
    expect(result.current.status).toBe('open');
    act(() => sock.push(uvMsg(1, [{ plate: 7, uv: 3 }])));
    expect(result.current.snapshot?.values.get(7)).toBe(3);
    act(() => sock.push(uvMsg(2, [{ plate: 7, uv: 4.5 }])));
    expect(result.current.snapshot?.values.get(7)).toBe(4.5);
    expect(result.current.received).toBe(2);
    act(() => sock.push({ type: 'error', message: 'Veri çekilemedi' }));
    expect(result.current.error).toBe('Veri çekilemedi');
    expect(result.current.snapshot?.values.get(7)).toBe(4.5); // son gerçek değer kalır
  });

  it('bağlantı koparsa artan aralıklarla yeniden bağlanır', () => {
    const { result } = renderHook(() => useLiveUv('ws://test:8765', true, WS));
    act(() => FakeServerSocket.instances[0].drop());
    expect(result.current.status).toBe('closed');
    act(() => jest.advanceTimersByTime(1999));
    expect(FakeServerSocket.instances).toHaveLength(1);
    act(() => jest.advanceTimersByTime(1));
    expect(FakeServerSocket.instances).toHaveLength(2);
    act(() => FakeServerSocket.instances[1].drop());
    act(() => jest.advanceTimersByTime(3999));
    expect(FakeServerSocket.instances).toHaveLength(2);
    act(() => jest.advanceTimersByTime(1));
    expect(FakeServerSocket.instances).toHaveLength(3);
  });

  it('kapalıyken bağlanmaz; kapanınca bağlantıyı kapatır', () => {
    renderHook(() => useLiveUv('ws://test:8765', false, WS));
    expect(FakeServerSocket.instances).toHaveLength(0);
    const { unmount } = renderHook(() => useLiveUv('ws://test:8765', true, WS));
    unmount();
    expect(FakeServerSocket.instances[0].closed).toBe(true);
  });
});
