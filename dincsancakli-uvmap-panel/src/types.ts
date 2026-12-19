/** Panel ayarları (Grafana'da panelin sağındaki "Options" bölümünde görünür). */
export type DisplayMode = 'areas' | 'points' | 'both' | 'relief';

export interface UvMapOptions {
  /** İller alan olarak mı, nokta olarak mı, ikisi birden mi boyansın */
  displayMode: DisplayMode;
  /** Haritada il adları yazsın mı */
  showLabels: boolean;
  /** DSÖ renk açıklaması (lejant) görünsün mü */
  showLegend: boolean;
  /** Uyarı kartları görünsün mü */
  showAlerts: boolean;
  /** Bu UV değeri ve üstündeki iller için uyarı gösterilir (varsayılan 3: DSÖ'ye göre UV 3'ten itibaren koruma gerekir) */
  alertThreshold: number;
  /** "Şu saatlerde dışarı çıkacağım" AI asistanı kutusu görünsün mü */
  showAssistant: boolean;
  /** Canlı veri: uv-live-server'dan WebSocket ile anlık UV al */
  liveEnabled: boolean;
  /** WebSocket sunucusunun adresi */
  liveUrl: string;
}

/** uv-live-server'ın varsayılan adresi (docker compose ile 8765 portunda çalışır) */
export const DEFAULT_LIVE_URL = 'ws://localhost:8765';

/** Ödev şartı: iki öğrencinin adı panelde her zaman görünür. */
export const DEVELOPERS = 'İlkim Dinç & Zeliha Ece Sancaklı';
export const COURSE = 'MIS 233 · Fall 2026';
