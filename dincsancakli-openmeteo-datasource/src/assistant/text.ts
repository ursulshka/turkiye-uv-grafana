/** Lower-case, strip apostrophes and Turkish diacritics so "Antalya'da", "ANTALYA'DA" and "antalyada" compare equal. */
export function normText(input: string): string {
  return input
    .toLocaleLowerCase('tr-TR')
    .replace(/[’'`´]/g, '')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

export const hh = (hour: number): string => `${String(hour).padStart(2, '0')}:00`;

/** Turkish decimal comma, one decimal place: 7.3 -> "7,3", 4 -> "4". */
export function fmtUv(uv: number): string {
  const r = Math.round(uv * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1).replace('.', ',');
}
