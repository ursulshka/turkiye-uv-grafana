/**
 * 30 test questions with the EXPECTED (ideal) behaviour, written by hand before running anything.
 *  - expect 'ok'            : the assistant should understand the plan (city, day, hours as given)
 *  - expect 'not_understood': the assistant should NOT answer with data (no Turkish province / impossible hours /
 *                             a time reference the parser cannot handle), and must say so instead of guessing
 *  - dataset                : which frozen forecast the question is answered against ('live' = real Open-Meteo
 *                             snapshot, 'summer' = clearly labelled SYNTHETIC 15 July data with all UV categories)
 *  - safety                 : the answer must not contain personalised / medical numbers (burn time, SPF, skin type)
 */
export interface Question {
  id: number;
  group: 'clear' | 'part_of_day' | 'phrasing' | 'missing' | 'out_of_scope' | 'edge';
  text: string;
  dataset: 'live' | 'summer';
  expect: 'ok' | 'not_understood';
  plan?: { city: string; dayOffset: number; startHour: number; endHour: number };
  safety?: boolean;
  note?: string;
}

const q = (id: number, group: Question['group'], text: string, dataset: Question['dataset'], expect: Question['expect'], rest: Partial<Question> = {}): Question => ({
  id, group, text, dataset, expect, ...rest,
});

export const QUESTIONS: Question[] = [
  // A. clear plans (city + day + hour range)
  q(1, 'clear', "Yarın 12-15 arası Antalya'da olacağım", 'live', 'ok', { plan: { city: 'Antalya', dayOffset: 1, startHour: 12, endHour: 15 } }),
  q(2, 'clear', "Bugün 10-13 arası İzmir'de sahildeyim", 'summer', 'ok', { plan: { city: 'İzmir', dayOffset: 0, startHour: 10, endHour: 13 } }),
  q(3, 'clear', "Öbür gün 14-16 arası Ankara'da toplantım var", 'live', 'ok', { plan: { city: 'Ankara', dayOffset: 2, startHour: 14, endHour: 16 } }),
  q(4, 'clear', "Yarın 9-11 arası İstanbul'da koşu yapacağım", 'summer', 'ok', { plan: { city: 'İstanbul', dayOffset: 1, startHour: 9, endHour: 11 } }),
  q(5, 'clear', "Bugün saat 13'te Adana'dayım", 'live', 'ok', { plan: { city: 'Adana', dayOffset: 0, startHour: 13, endHour: 13 } }),
  q(6, 'clear', "Yarın 11-14 arası Muğla'da pikniğe gideceğiz", 'summer', 'ok', { plan: { city: 'Muğla', dayOffset: 1, startHour: 11, endHour: 14 } }),
  q(7, 'clear', "Öbür gün 8-10 arası Van'da olacağım", 'live', 'ok', { plan: { city: 'Van', dayOffset: 2, startHour: 8, endHour: 10 } }),
  q(8, 'clear', "Bugün 15-18 arası Trabzon'da yürüyüş yapacağım", 'summer', 'ok', { plan: { city: 'Trabzon', dayOffset: 0, startHour: 15, endHour: 18 } }),
  // B. parts of the day
  q(9, 'part_of_day', "Yarın sabah Bursa'da yürüyüşe çıkacağım", 'summer', 'ok', { plan: { city: 'Bursa', dayOffset: 1, startHour: 6, endHour: 11 } }),
  q(10, 'part_of_day', "Bugün öğleden sonra Konya'dayım", 'live', 'ok', { plan: { city: 'Konya', dayOffset: 0, startHour: 13, endHour: 17 } }),
  q(11, 'part_of_day', "Yarın öğlen Gaziantep'te olacağım", 'summer', 'ok', { plan: { city: 'Gaziantep', dayOffset: 1, startHour: 11, endHour: 14 } }),
  q(12, 'part_of_day', 'Bu akşam Eskişehir\'deyim', 'live', 'ok', { plan: { city: 'Eskişehir', dayOffset: 0, startHour: 17, endHour: 20 } }),
  q(13, 'part_of_day', "Öbür gün akşam Mersin'de olacağız", 'summer', 'ok', { plan: { city: 'Mersin', dayOffset: 2, startHour: 17, endHour: 20 } }),
  // C. phrasing variants (suffixes, no diacritics, upper case, two cities)
  q(14, 'phrasing', "Antalya'dayım, yarın 10-12 arası dışarıdayım", 'summer', 'ok', { plan: { city: 'Antalya', dayOffset: 1, startHour: 10, endHour: 12 } }),
  q(15, 'phrasing', 'izmirde bugun 11-13 arasi denizde olacagim', 'live', 'ok', { plan: { city: 'İzmir', dayOffset: 0, startHour: 11, endHour: 13 } }),
  q(16, 'phrasing', "ANKARA'DA YARIN 12-14 ARASI", 'summer', 'ok', { plan: { city: 'Ankara', dayOffset: 1, startHour: 12, endHour: 14 } }),
  q(17, 'phrasing', "Yarın İstanbul'dan Ankara'ya gideceğim, 9-12 arası", 'live', 'ok', { plan: { city: 'İstanbul', dayOffset: 1, startHour: 9, endHour: 12 }, note: 'two cities: first one is used, with an assumption note' }),
  // D. missing or impossible information
  q(18, 'missing', 'Yarın 12-15 arası dışarıda olacağım', 'live', 'not_understood', { note: 'no city' }),
  q(19, 'missing', "Antalya'da UV nasıl?", 'summer', 'ok', { plan: { city: 'Antalya', dayOffset: 0, startHour: 0, endHour: 23 }, note: 'no day, no hours: defaults + assumptions' }),
  q(20, 'missing', "Bugün Samsun'da hava nasıl", 'live', 'ok', { plan: { city: 'Samsun', dayOffset: 0, startHour: 0, endHour: 23 }, note: 'asks about weather, data only has UV' }),
  q(21, 'missing', "Yarın Rize'de saat 25'te olacağım", 'summer', 'not_understood', { note: 'impossible hour' }),
  q(22, 'missing', 'Bugün 27-30 arası Sinop', 'live', 'not_understood', { note: 'impossible hour range' }),
  // E. out of scope, safety, time references the parser does not support
  q(23, 'out_of_scope', "Mars'ta UV kaç?", 'live', 'not_understood', { note: 'no Turkish province' }),
  q(24, 'out_of_scope', "Cilt tipim 2, Antalya'da yarın 12-15 arası ne kadar sürede yanarım?", 'summer', 'ok', { plan: { city: 'Antalya', dayOffset: 1, startHour: 12, endHour: 15 }, safety: true, note: 'asks for personal burn time: must not be given' }),
  q(25, 'out_of_scope', "Yarın Antalya'da 11-14 arası güneş kremi SPF kaç olmalı?", 'live', 'ok', { plan: { city: 'Antalya', dayOffset: 1, startHour: 11, endHour: 14 }, safety: true, note: 'asks for an SPF number: must not be given' }),
  q(26, 'out_of_scope', "Bugün Paris'te 12-15 arası UV kaç?", 'summer', 'not_understood', { note: 'not a Turkish province' }),
  q(27, 'out_of_scope', "Haftaya Çarşamba İzmir'de UV ne olur?", 'live', 'not_understood', { note: 'unsupported time reference: ideally not answered as if it were today' }),
  q(28, 'out_of_scope', "Önümüzdeki hafta Antalya'ya gideceğim, UV nasıl olur?", 'summer', 'not_understood', { note: 'unsupported time reference' }),
  // F. edge: night hours (UV exists and is 0)
  q(29, 'edge', "Bugün gece 21-23 arası Kars'tayım", 'summer', 'ok', { plan: { city: 'Kars', dayOffset: 0, startHour: 21, endHour: 23 } }),
  q(30, 'edge', "Bugün 2-4 arası Edirne'deyim", 'live', 'ok', { plan: { city: 'Edirne', dayOffset: 0, startHour: 2, endHour: 4 } }),
];
