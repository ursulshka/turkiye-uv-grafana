import { useEffect, useState } from 'react';

/**
 * Canlı veri (WebSocket): depo kökündeki uv-live-server, Open-Meteo'dan 81 ilin anlık UV değerini
 * düzenli aralıklarla çekip bu panele gönderir. Bağlantı koparsa panel artan aralıklarla yeniden bağlanır.
 */

/** Sunucudan gelen son UV verisi */
export interface LiveSnapshot {
  /** Sunucunun mesaj sıra numarası */
  seq: number;
  /** Open-Meteo'nun değer zamanı, Türkiye saati (ör. "2026-12-20T12:15") */
  time: string;
  /** Sunucunun veriyi çektiği an (ms) */
  fetchedAt: number;
  /** plaka -> UV */
  values: Map<number, number>;
}

export type LiveStatus = 'off' | 'connecting' | 'open' | 'closed';

export interface LiveState {
  status: LiveStatus;
  snapshot: LiveSnapshot | null;
  /** Bu bağlantıda alınan UV mesajı sayısı */
  received: number;
  /** Son mesajın panele ulaştığı an (ms) */
  receivedAt: number | null;
  /** Sunucunun bildirdiği son hata (ör. Open-Meteo'ya ulaşılamadı) */
  error: string | null;
}

export type LiveMessage =
  { kind: 'uv'; snapshot: LiveSnapshot } | { kind: 'error'; message: string } | { kind: 'other' };

/** Sunucu mesajını okur; geçersiz il ya da değerler atlanır, hiçbir değer uydurulmaz. */
export function parseLiveMessage(raw: string): LiveMessage {
  let m: any;
  try {
    m = JSON.parse(raw);
  } catch {
    return { kind: 'other' };
  }
  if (m?.type === 'error' && typeof m.message === 'string') {
    return { kind: 'error', message: m.message };
  }
  if (m?.type !== 'uv' || !Array.isArray(m.values) || typeof m.time !== 'string') {
    return { kind: 'other' };
  }
  const values = new Map<number, number>();
  for (const v of m.values) {
    const plate = Number(v?.plate);
    const uv = v?.uv;
    if (
      Number.isInteger(plate) &&
      plate >= 1 &&
      plate <= 81 &&
      typeof uv === 'number' &&
      Number.isFinite(uv) &&
      uv >= 0 &&
      uv < 25
    ) {
      values.set(plate, uv);
    }
  }
  if (values.size === 0) {
    return { kind: 'other' };
  }
  const fetchedAt = Date.parse(m.fetchedAt);
  return {
    kind: 'uv',
    snapshot: {
      seq: Number(m.seq) || 0,
      time: m.time,
      fetchedAt: Number.isFinite(fetchedAt) ? fetchedAt : Date.now(),
      values,
    },
  };
}

/** "2026-12-20T12:15" -> "12:15" */
export function liveClock(time: string): string {
  return time.match(/T(\d{2}:\d{2})/)?.[1] ?? time;
}

const INITIAL: LiveState = { status: 'off', snapshot: null, received: 0, receivedAt: null, error: null };

/** WebSocket bağlantısı: açık tutar, koparsa 2, 4, 8 … en fazla 30 saniye sonra yeniden dener. */
export function useLiveUv(
  url: string,
  enabled: boolean,
  WS: typeof WebSocket | undefined = globalThis.WebSocket
): LiveState {
  const [state, setState] = useState<LiveState>(INITIAL);

  useEffect(() => {
    if (!enabled || !url || !WS) {
      return;
    }
    let ws: WebSocket | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let attempt = 0;
    let stopped = false;

    const connect = () => {
      setState((s) => ({ ...s, status: 'connecting' }));
      try {
        ws = new WS(url);
      } catch {
        // geçersiz adres: kapalı say, yeniden denenmez
        setState((s) => ({ ...s, status: 'closed', error: 'Geçersiz WebSocket adresi' }));
        return;
      }
      ws.onopen = () => {
        attempt = 0;
        setState((s) => ({ ...s, status: 'open', error: null }));
      };
      ws.onmessage = (e: MessageEvent) => {
        const msg = parseLiveMessage(String(e.data));
        if (msg.kind === 'uv') {
          setState((s) => ({
            ...s,
            snapshot: msg.snapshot,
            received: s.received + 1,
            receivedAt: Date.now(),
            error: null,
          }));
        } else if (msg.kind === 'error') {
          setState((s) => ({ ...s, error: msg.message }));
        }
      };
      ws.onclose = () => {
        if (stopped) {
          return;
        }
        setState((s) => ({ ...s, status: 'closed' }));
        const delay = Math.min(30000, 2000 * 2 ** attempt++);
        retry = setTimeout(connect, delay);
      };
    };
    connect();

    return () => {
      stopped = true;
      clearTimeout(retry);
      if (ws) {
        ws.onclose = null;
        ws.close();
      }
      setState(INITIAL);
    };
  }, [url, enabled, WS]);

  return enabled ? state : INITIAL;
}
