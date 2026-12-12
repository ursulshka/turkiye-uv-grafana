/** Panel ayarları (Grafana'da panelin sağındaki "Options" bölümünde görünür). */
export type DisplayMode = 'areas' | 'points' | 'both';

export interface UvMapOptions {
  /** İller alan olarak mı, nokta olarak mı, ikisi birden mi boyansın */
  displayMode: DisplayMode;
  /** Haritada il adları yazsın mı */
  showLabels: boolean;
  /** DSÖ renk açıklaması (lejant) görünsün mü */
  showLegend: boolean;
}

/** Ödev şartı: iki öğrencinin adı panelde her zaman görünür. */
export const DEVELOPERS = 'İlkim Dinç & Zeliha Ece Sancaklı';
export const COURSE = 'MIS 233 · Fall 2026';
