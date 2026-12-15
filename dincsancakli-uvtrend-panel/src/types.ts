/** Panel ayarları (panelin sağındaki "Options" bölümü). */
export interface UvTrendOptions {
  /** Gösterilecek il (plaka ya da ad). Boşsa veride gelen ilk il; "$city" gibi pano değişkeni veri sorgusunda kullanılır. */
  city: string;
  /** DSÖ kategorilerinin renkli arka plan bantları */
  showBands: boolean;
  /** Açık gökyüzü (bulutsuz) UV tahmini kesikli çizgi olarak */
  showClearSky: boolean;
  /** "Şimdi" dikey çizgisi */
  showNow: boolean;
  /** Her günün tepe noktası ve saati */
  showPeaks: boolean;
}

export const DEFAULT_OPTIONS: UvTrendOptions = {
  city: '',
  showBands: true,
  showClearSky: true,
  showNow: true,
  showPeaks: true,
};

/** Ödev şartı: iki öğrencinin adı panelde her zaman görünür. */
export const DEVELOPERS = 'İlkim Dinç & Zeliha Ece Sancaklı';
export const COURSE = 'MIS 233 · Fall 2026';
