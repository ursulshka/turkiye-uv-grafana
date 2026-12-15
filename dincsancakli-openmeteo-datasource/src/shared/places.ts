/**
 * Asistanın tanıdığı yerler: semtler, sahiller, kayak merkezleri, yaylalar, dağlar ve turistik yerler.
 * Her yer bir ile bağlıdır; asistan o ilin merkezi için Open-Meteo UV tahminini kullanır ve
 * cevapta yerin hangi ilde olduğunu söyler.
 *
 * Koordinatlar yaklaşık konumdur ve il sınırına düştüğü kontrol edilmiştir (Natural Earth il sınırları).
 * Rakım (elevation) yalnızca kayak merkezi, yayla ve dağlarda vardır: tesis noktası için Open-Meteo Elevation API
 * (Copernicus DEM), dağlarda bilinen zirve yüksekliği. Rakım notu bu değere göre yazılır.
 *
 * capitalizedOnly: günlük bir kelimeyle karışabilen adlar ("kemer", "bebek", "kaş", "çeşme", "side"...)
 * yalnızca soruda büyük harfle yazıldığında ("Kemer'de", "KAŞ") yer olarak kabul edilir.
 */
export type PlaceKind = 'semt' | 'sahil' | 'doga' | 'turistik' | 'kayak' | 'yayla' | 'dag';

export interface Place {
  name: string;
  kind: PlaceKind;
  plate: number;
  lat: number;
  lon: number;
  /** metre (kayak merkezi, yayla, dağ) */
  elevation?: number;
  /** Başka yazılışlar (küçük harf, Türkçe karaktersiz de olabilir) */
  aliases?: string[];
  capitalizedOnly?: boolean;
}

export const PLACES: Place[] = [
  { name: 'Taksim', kind: 'semt', plate: 34, lat: 41.037, lon: 28.985 },
  { name: 'Kadıköy', kind: 'semt', plate: 34, lat: 40.99, lon: 29.029 },
  { name: 'Beşiktaş', kind: 'semt', plate: 34, lat: 41.043, lon: 29.007 },
  { name: 'Sultanahmet', kind: 'semt', plate: 34, lat: 41.0055, lon: 28.9768 },
  { name: 'Üsküdar', kind: 'semt', plate: 34, lat: 41.026, lon: 29.015 },
  { name: 'Ortaköy', kind: 'semt', plate: 34, lat: 41.0475, lon: 29.027 },
  { name: 'Eminönü', kind: 'semt', plate: 34, lat: 41.017, lon: 28.97 },
  { name: 'Karaköy', kind: 'semt', plate: 34, lat: 41.024, lon: 28.977 },
  { name: 'Galata', kind: 'semt', plate: 34, lat: 41.0256, lon: 28.9742 },
  { name: 'Beyoğlu', kind: 'semt', plate: 34, lat: 41.036, lon: 28.977 },
  { name: 'Bebek', kind: 'semt', plate: 34, lat: 41.077, lon: 29.043, capitalizedOnly: true },
  { name: 'Bağdat Caddesi', kind: 'semt', plate: 34, lat: 40.964, lon: 29.068 },
  { name: 'Büyükada', kind: 'sahil', plate: 34, lat: 40.86, lon: 29.12 },
  { name: 'Belgrad Ormanı', kind: 'doga', plate: 34, lat: 41.18, lon: 28.97 },
  { name: 'Kilyos', kind: 'sahil', plate: 34, lat: 41.246, lon: 29.02 },
  { name: 'Şile', kind: 'sahil', plate: 34, lat: 41.176, lon: 29.612 },
  { name: 'Kızılay', kind: 'semt', plate: 6, lat: 39.9208, lon: 32.8541 },
  { name: 'Çankaya', kind: 'semt', plate: 6, lat: 39.9, lon: 32.86 },
  { name: 'Anıtkabir', kind: 'semt', plate: 6, lat: 39.925, lon: 32.837 },
  { name: 'Ulus', kind: 'semt', plate: 6, lat: 39.941, lon: 32.854, capitalizedOnly: true },
  { name: 'Eymir Gölü', kind: 'doga', plate: 6, lat: 39.825, lon: 32.815, aliases: ['eymir'] },
  { name: 'Alsancak', kind: 'semt', plate: 35, lat: 38.438, lon: 27.143 },
  { name: 'Karşıyaka', kind: 'semt', plate: 35, lat: 38.46, lon: 27.11 },
  { name: 'Konak', kind: 'semt', plate: 35, lat: 38.419, lon: 27.129, capitalizedOnly: true },
  { name: 'Çeşme', kind: 'sahil', plate: 35, lat: 38.324, lon: 26.303, capitalizedOnly: true },
  { name: 'Alaçatı', kind: 'sahil', plate: 35, lat: 38.282, lon: 26.374 },
  { name: 'Urla', kind: 'sahil', plate: 35, lat: 38.323, lon: 26.764 },
  { name: 'Foça', kind: 'sahil', plate: 35, lat: 38.67, lon: 26.757 },
  {
    name: 'Efes',
    kind: 'turistik',
    plate: 35,
    lat: 37.939,
    lon: 27.341,
    aliases: ['efes antik kenti'],
    capitalizedOnly: true,
  },
  { name: 'Bergama', kind: 'turistik', plate: 35, lat: 39.12, lon: 27.18 },
  { name: 'Konyaaltı', kind: 'sahil', plate: 7, lat: 36.865, lon: 30.63 },
  { name: 'Lara', kind: 'sahil', plate: 7, lat: 36.855, lon: 30.79, capitalizedOnly: true },
  { name: 'Kaleiçi', kind: 'semt', plate: 7, lat: 36.884, lon: 30.705 },
  { name: 'Kemer', kind: 'sahil', plate: 7, lat: 36.599, lon: 30.56, capitalizedOnly: true },
  { name: 'Kaş', kind: 'sahil', plate: 7, lat: 36.202, lon: 29.637, capitalizedOnly: true },
  { name: 'Side', kind: 'sahil', plate: 7, lat: 36.767, lon: 31.39, capitalizedOnly: true },
  { name: 'Alanya', kind: 'sahil', plate: 7, lat: 36.544, lon: 31.999 },
  { name: 'Kleopatra Plajı', kind: 'sahil', plate: 7, lat: 36.544, lon: 31.98, aliases: ['kleopatra'] },
  { name: 'Olimpos', kind: 'sahil', plate: 7, lat: 36.396, lon: 30.472, aliases: ['olympos'] },
  { name: 'Çıralı', kind: 'sahil', plate: 7, lat: 36.411, lon: 30.48 },
  { name: 'Patara', kind: 'sahil', plate: 7, lat: 36.26, lon: 29.315 },
  { name: 'Tahtalı Dağı', kind: 'dag', plate: 7, lat: 36.538, lon: 30.443, elevation: 2366, aliases: ['tahtali'] },
  {
    name: 'Saklıkent Kayak Merkezi',
    kind: 'kayak',
    plate: 7,
    lat: 36.87,
    lon: 30.33,
    elevation: 1687,
    aliases: ['saklikent kayak'],
  },
  { name: 'Bodrum', kind: 'sahil', plate: 48, lat: 37.035, lon: 27.43 },
  { name: 'Marmaris', kind: 'sahil', plate: 48, lat: 36.855, lon: 28.274 },
  { name: 'Fethiye', kind: 'sahil', plate: 48, lat: 36.622, lon: 29.115 },
  { name: 'Ölüdeniz', kind: 'sahil', plate: 48, lat: 36.55, lon: 29.115 },
  { name: 'Datça', kind: 'sahil', plate: 48, lat: 36.729, lon: 27.687 },
  { name: 'Dalyan', kind: 'sahil', plate: 48, lat: 36.835, lon: 28.642 },
  { name: 'İztuzu', kind: 'sahil', plate: 48, lat: 36.78, lon: 28.62, aliases: ['iztuzu plaji'] },
  { name: 'Akyaka', kind: 'sahil', plate: 48, lat: 37.054, lon: 28.329 },
  { name: 'Kelebekler Vadisi', kind: 'sahil', plate: 48, lat: 36.528, lon: 29.106 },
  { name: 'Göcek', kind: 'sahil', plate: 48, lat: 36.753, lon: 28.94 },
  { name: 'Saklıkent Kanyonu', kind: 'doga', plate: 48, lat: 36.47, lon: 29.405, aliases: ['saklikent kanyon'] },
  { name: 'Kuşadası', kind: 'sahil', plate: 9, lat: 37.858, lon: 27.261 },
  { name: 'Didim', kind: 'sahil', plate: 9, lat: 37.375, lon: 27.268 },
  { name: 'Ayvalık', kind: 'sahil', plate: 10, lat: 39.319, lon: 26.693 },
  { name: 'Cunda', kind: 'sahil', plate: 10, lat: 39.336, lon: 26.66 },
  { name: 'Bozcaada', kind: 'sahil', plate: 17, lat: 39.835, lon: 26.07 },
  { name: 'Gökçeada', kind: 'sahil', plate: 17, lat: 40.16, lon: 25.84 },
  { name: 'Truva', kind: 'turistik', plate: 17, lat: 39.957, lon: 26.239, aliases: ['troya', 'troia'] },
  { name: 'Amasra', kind: 'sahil', plate: 74, lat: 41.746, lon: 32.386 },
  { name: 'İğneada', kind: 'sahil', plate: 39, lat: 41.877, lon: 27.985 },
  { name: 'Pamukkale', kind: 'turistik', plate: 20, lat: 37.92, lon: 29.12 },
  { name: 'Kapadokya', kind: 'turistik', plate: 50, lat: 38.643, lon: 34.829 },
  { name: 'Göreme', kind: 'turistik', plate: 50, lat: 38.643, lon: 34.829 },
  { name: 'Ürgüp', kind: 'turistik', plate: 50, lat: 38.63, lon: 34.912 },
  { name: 'Uçhisar', kind: 'turistik', plate: 50, lat: 38.63, lon: 34.805 },
  { name: 'Abant Gölü', kind: 'doga', plate: 14, lat: 40.606, lon: 31.282, aliases: ['abant'] },
  { name: 'Yedigöller', kind: 'doga', plate: 14, lat: 40.94, lon: 31.74 },
  { name: 'Sapanca', kind: 'doga', plate: 54, lat: 40.693, lon: 30.27, aliases: ['sapanca golu'] },
  { name: 'Eğirdir', kind: 'doga', plate: 32, lat: 37.874, lon: 30.85, aliases: ['egirdir golu'] },
  { name: 'Sümela Manastırı', kind: 'turistik', plate: 61, lat: 40.69, lon: 39.658, aliases: ['sumela'] },
  { name: 'Göbeklitepe', kind: 'turistik', plate: 63, lat: 37.223, lon: 38.922 },
  { name: 'Balıklıgöl', kind: 'turistik', plate: 63, lat: 37.146, lon: 38.786 },
  { name: 'Zeugma', kind: 'turistik', plate: 27, lat: 37.057, lon: 37.867 },
  { name: 'Akdamar Adası', kind: 'turistik', plate: 65, lat: 38.341, lon: 43.035, aliases: ['akdamar'] },
  { name: 'Uludağ', kind: 'kayak', plate: 16, lat: 40.105, lon: 29.125, elevation: 1895 },
  { name: 'Kartalkaya', kind: 'kayak', plate: 14, lat: 40.615, lon: 31.75, elevation: 1735 },
  {
    name: 'Ilgaz Kayak Merkezi',
    kind: 'kayak',
    plate: 18,
    lat: 41.06,
    lon: 33.72,
    elevation: 1938,
    aliases: ['ilgaz kayak', 'yildiztepe'],
  },
  { name: 'Erciyes', kind: 'kayak', plate: 38, lat: 38.55, lon: 35.47, elevation: 2936, aliases: ['erciyes dagi'] },
  { name: 'Palandöken', kind: 'kayak', plate: 25, lat: 39.84, lon: 41.29, elevation: 2773 },
  { name: 'Sarıkamış', kind: 'kayak', plate: 36, lat: 40.32, lon: 42.57, elevation: 2206 },
  { name: 'Davraz', kind: 'kayak', plate: 32, lat: 37.76, lon: 30.75, elevation: 2372 },
  { name: 'Ayder Yaylası', kind: 'yayla', plate: 53, lat: 40.952, lon: 41.105, elevation: 1272, aliases: ['ayder'] },
  { name: 'Uzungöl', kind: 'yayla', plate: 61, lat: 40.619, lon: 40.294, elevation: 1113 },
  {
    name: 'Kaçkar Dağları',
    kind: 'dag',
    plate: 53,
    lat: 40.834,
    lon: 41.161,
    elevation: 3937,
    aliases: ['kackar', 'kackar dagi'],
  },
  { name: 'Nemrut Dağı', kind: 'dag', plate: 2, lat: 37.981, lon: 38.741, elevation: 2134, aliases: ['nemrut'] },
  { name: 'Ağrı Dağı', kind: 'dag', plate: 4, lat: 39.702, lon: 44.298, elevation: 5137 },
  { name: 'Kaz Dağları', kind: 'dag', plate: 10, lat: 39.7, lon: 26.88, elevation: 1774, aliases: ['kaz dagi'] },
];
