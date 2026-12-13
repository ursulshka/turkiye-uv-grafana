/**
 * WHO / WMO UV Index categories (general public guidance, NOT personalised or medical advice).
 * Same rule as the map panel: the forecast value is rounded to the nearest whole index
 * (0-2 Low, 3-5 Moderate, 6-7 High, 8-10 Very high, 11+ Extreme), so text answers and map colours agree.
 */
export type UvCategoryId = 'low' | 'moderate' | 'high' | 'very_high' | 'extreme';

export interface UvCategory {
  id: UvCategoryId;
  /** Turkish display name */
  label: string;
  /** English name (as used by WHO) */
  labelEn: string;
  /** Lower bound (inclusive) of the UV index range */
  min: number;
  /** Colour from the standard WHO UV scale */
  color: string;
  /** Short general advice (Turkish) */
  advice: string;
}

export const UV_CATEGORIES: UvCategory[] = [
  {
    id: 'low',
    label: 'Düşük',
    labelEn: 'Low',
    min: 0,
    color: '#4eb400',
    advice: 'Çoğu kişi için özel bir korunma gerekmez.',
  },
  {
    id: 'moderate',
    label: 'Orta',
    labelEn: 'Moderate',
    min: 3,
    color: '#f7e400',
    advice: 'Öğle saatlerinde gölgeyi tercih edin; şapka, güneş gözlüğü ve güneş kremi kullanın.',
  },
  {
    id: 'high',
    label: 'Yüksek',
    labelEn: 'High',
    min: 6,
    color: '#f85900',
    advice: 'Korunma gerekir: gölgede kalın, şapka, güneş gözlüğü ve güneş kremi kullanın; öğle saatlerinde güneşte kalmayı azaltın.',
  },
  {
    id: 'very_high',
    label: 'Çok Yüksek',
    labelEn: 'Very high',
    min: 8,
    color: '#d8001d',
    advice: 'Ek önlem gerekir: öğle saatlerinde gölgede kalın, şapka, güneş gözlüğü ve güneş kremi kullanın.',
  },
  {
    id: 'extreme',
    label: 'Aşırı',
    labelEn: 'Extreme',
    min: 11,
    color: '#998cff',
    advice: 'Maksimum önlem gerekir: mümkünse öğle saatlerinde dışarı çıkmayın; gölge, şapka, güneş gözlüğü ve güneş kremi şart.',
  },
];

export const NO_DATA_COLOR = '#8e8e8e';

export const MEDICAL_DISCLAIMER =
  'Bu bilgi genel DSÖ UV kategorilerine dayanır ve tıbbi tavsiye değildir. UV değerleri ölçüm değil, hava tahmin modeli çıktısıdır.';

/** Default threshold of the "high UV" warning cards (panel option, user adjustable). */
export const DEFAULT_WARNING_THRESHOLD = 8;

export function uvCategory(uv: number | null | undefined): UvCategory | null {
  if (uv === null || uv === undefined || !Number.isFinite(uv) || uv < 0) {
    return null;
  }
  const v = Math.round(uv);
  let found = UV_CATEGORIES[0];
  for (const c of UV_CATEGORIES) {
    if (v >= c.min) {
      found = c;
    }
  }
  return found;
}

export function uvColor(uv: number | null | undefined): string {
  return uvCategory(uv)?.color ?? NO_DATA_COLOR;
}
