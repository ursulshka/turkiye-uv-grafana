/** Province centres (81 il). Coordinates are the same as the map panel's src/data/cities.json (Natural Earth populated places). */
export interface City {
  plate: number;
  name: string;
  lat: number;
  lon: number;
}

export const CITIES: City[] = [
  { plate: 1, name: 'Adana', lat: 36.9969, lon: 35.3181 },
  { plate: 2, name: 'Adıyaman', lat: 37.7704, lon: 38.2799 },
  { plate: 3, name: 'Afyonkarahisar', lat: 38.7504, lon: 30.55 },
  { plate: 4, name: 'Ağrı', lat: 39.7198, lon: 43.0513 },
  { plate: 5, name: 'Amasya', lat: 40.6537, lon: 35.833 },
  { plate: 6, name: 'Ankara', lat: 39.9292, lon: 32.8624 },
  { plate: 7, name: 'Antalya', lat: 36.8919, lon: 30.698 },
  { plate: 8, name: 'Artvin', lat: 41.183, lon: 41.818 },
  { plate: 9, name: 'Aydın', lat: 37.85, lon: 27.85 },
  { plate: 10, name: 'Balıkesir', lat: 39.6504, lon: 27.89 },
  { plate: 11, name: 'Bilecik', lat: 40.15, lon: 29.983 },
  { plate: 12, name: 'Bingöl', lat: 38.885, lon: 40.498 },
  { plate: 13, name: 'Bitlis', lat: 38.394, lon: 42.123 },
  { plate: 14, name: 'Bolu', lat: 40.7363, lon: 31.6061 },
  { plate: 15, name: 'Burdur', lat: 37.7167, lon: 30.2833 },
  { plate: 16, name: 'Bursa', lat: 40.2019, lon: 29.0681 },
  { plate: 17, name: 'Çanakkale', lat: 40.1459, lon: 26.4064 },
  { plate: 18, name: 'Çankırı', lat: 40.607, lon: 33.621 },
  { plate: 19, name: 'Çorum', lat: 40.52, lon: 34.95 },
  { plate: 20, name: 'Denizli', lat: 37.7704, lon: 29.08 },
  { plate: 21, name: 'Diyarbakır', lat: 37.9204, lon: 40.23 },
  { plate: 22, name: 'Edirne', lat: 41.6704, lon: 26.57 },
  { plate: 23, name: 'Elazığ', lat: 38.68, lon: 39.23 },
  { plate: 24, name: 'Erzincan', lat: 39.7527, lon: 39.4928 },
  { plate: 25, name: 'Erzurum', lat: 39.9204, lon: 41.29 },
  { plate: 26, name: 'Eskişehir', lat: 39.795, lon: 30.53 },
  { plate: 27, name: 'Gaziantep', lat: 37.0769, lon: 37.383 },
  { plate: 28, name: 'Giresun', lat: 40.913, lon: 38.39 },
  { plate: 29, name: 'Gümüşhane', lat: 40.464, lon: 39.484 },
  { plate: 30, name: 'Hakkari', lat: 37.5744, lon: 43.7408 },
  { plate: 31, name: 'Hatay', lat: 36.2333, lon: 36.1167 },
  { plate: 32, name: 'Isparta', lat: 37.77, lon: 30.53 },
  { plate: 33, name: 'Mersin', lat: 36.8, lon: 34.62 },
  { plate: 34, name: 'İstanbul', lat: 41.1069, lon: 29.0081 },
  { plate: 35, name: 'İzmir', lat: 38.4381, lon: 27.1498 },
  { plate: 36, name: 'Kars', lat: 40.6085, lon: 43.0975 },
  { plate: 37, name: 'Kastamonu', lat: 41.389, lon: 33.783 },
  { plate: 38, name: 'Kayseri', lat: 38.735, lon: 35.49 },
  { plate: 39, name: 'Kırklareli', lat: 41.743, lon: 27.226 },
  { plate: 40, name: 'Kırşehir', lat: 39.142, lon: 34.171 },
  { plate: 41, name: 'Kocaeli', lat: 40.776, lon: 29.9306 },
  { plate: 42, name: 'Konya', lat: 37.877, lon: 32.4731 },
  { plate: 43, name: 'Kütahya', lat: 39.42, lon: 29.93 },
  { plate: 44, name: 'Malatya', lat: 38.3704, lon: 38.3 },
  { plate: 45, name: 'Manisa', lat: 38.6304, lon: 27.44 },
  { plate: 46, name: 'Kahramanmaraş', lat: 37.61, lon: 36.945 },
  { plate: 47, name: 'Mardin', lat: 37.3115, lon: 40.7427 },
  { plate: 48, name: 'Muğla', lat: 37.2164, lon: 28.3639 },
  { plate: 49, name: 'Muş', lat: 38.749, lon: 41.4969 },
  { plate: 50, name: 'Nevşehir', lat: 38.624, lon: 34.724 },
  { plate: 51, name: 'Niğde', lat: 37.976, lon: 34.694 },
  { plate: 52, name: 'Ordu', lat: 41.0004, lon: 37.8699 },
  { plate: 53, name: 'Rize', lat: 41.0208, lon: 40.5219 },
  { plate: 54, name: 'Sakarya', lat: 40.7667, lon: 30.4 },
  { plate: 55, name: 'Samsun', lat: 41.28, lon: 36.3437 },
  { plate: 56, name: 'Siirt', lat: 37.944, lon: 41.933 },
  { plate: 57, name: 'Sinop', lat: 42.023, lon: 35.153 },
  { plate: 58, name: 'Sivas', lat: 39.7454, lon: 37.035 },
  { plate: 59, name: 'Tekirdağ', lat: 40.9909, lon: 27.51 },
  { plate: 60, name: 'Tokat', lat: 40.306, lon: 36.563 },
  { plate: 61, name: 'Trabzon', lat: 40.98, lon: 39.72 },
  { plate: 62, name: 'Tunceli', lat: 39.1167, lon: 39.5333 },
  { plate: 63, name: 'Şanlıurfa', lat: 37.17, lon: 38.795 },
  { plate: 64, name: 'Uşak', lat: 38.6804, lon: 29.42 },
  { plate: 65, name: 'Van', lat: 38.4954, lon: 43.4 },
  { plate: 66, name: 'Yozgat', lat: 39.818, lon: 34.815 },
  { plate: 67, name: 'Zonguldak', lat: 41.4304, lon: 31.78 },
  { plate: 68, name: 'Aksaray', lat: 38.3566, lon: 33.8772 },
  { plate: 69, name: 'Bayburt', lat: 40.2859, lon: 40.3056 },
  { plate: 70, name: 'Karaman', lat: 37.1815, lon: 33.215 },
  { plate: 71, name: 'Kırıkkale', lat: 39.9011, lon: 33.778 },
  { plate: 72, name: 'Batman', lat: 37.8904, lon: 41.14 },
  { plate: 73, name: 'Şırnak', lat: 37.4047, lon: 42.5455 },
  { plate: 74, name: 'Bartın', lat: 41.5857, lon: 32.4688 },
  { plate: 75, name: 'Ardahan', lat: 41.1809, lon: 42.8342 },
  { plate: 76, name: 'Iğdır', lat: 39.811, lon: 44.0317 },
  { plate: 77, name: 'Yalova', lat: 40.6154, lon: 29.2036 },
  { plate: 78, name: 'Karabük', lat: 41.2347, lon: 32.5067 },
  { plate: 79, name: 'Kilis', lat: 36.7204, lon: 37.12 },
  { plate: 80, name: 'Osmaniye', lat: 37.1737, lon: 36.3011 },
  { plate: 81, name: 'Düzce', lat: 40.8631, lon: 31.3231 },
];

const norm = (s: string) =>
  s
    .toLocaleLowerCase('tr-TR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i');

/**
 * Resolve a comma separated list of plate codes or names ("34, ankara, 7") to cities.
 * Empty input means all 81 provinces. Unknown tokens are reported in `unknown`.
 */
export function resolveCities(input: string | undefined): { cities: City[]; unknown: string[] } {
  const tokens = (input ?? '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
  if (tokens.length === 0) {
    return { cities: CITIES, unknown: [] };
  }
  const found: City[] = [];
  const unknown: string[] = [];
  for (const t of tokens) {
    const byPlate = /^\d+$/.test(t) ? CITIES.find((c) => c.plate === Number(t)) : undefined;
    const byName = CITIES.find((c) => norm(c.name) === norm(t));
    const hit = byPlate ?? byName;
    if (hit) {
      if (!found.includes(hit)) {
        found.push(hit);
      }
    } else {
      unknown.push(t);
    }
  }
  return { cities: found, unknown };
}
