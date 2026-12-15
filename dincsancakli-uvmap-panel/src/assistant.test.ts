import { dayLabel, istanbulDayStart, isAssistantApi, planStartTime, planSummary } from './assistant';

const plan = { city: 'Antalya', plate: 7, dayOffset: 1, startHour: 12, endHour: 15, assumptions: [] };

describe('assistant yardımcıları', () => {
  it('İstanbul saatine göre günün başlangıcını bulur (gece yarısından sonra da)', () => {
    const now = Date.parse('2026-12-14T01:30:00+03:00');
    expect(istanbulDayStart(now)).toBe(Date.parse('2026-12-14T00:00:00+03:00'));
  });

  it('plandaki gün ve saati zamana çevirir (yarın 12:00)', () => {
    const now = Date.parse('2026-12-14T16:00:00+03:00');
    expect(planStartTime(plan, now)).toBe(Date.parse('2026-12-15T12:00:00+03:00'));
  });

  it('kart başlığını yazar', () => {
    expect(planSummary(plan)).toBe('Antalya · yarın · 12:00–15:00');
    expect(planSummary({ ...plan, dayOffset: 0, startHour: 0, endHour: 23 })).toBe('Antalya · bugün · gün boyu');
    expect(dayLabel(2)).toBe('öbür gün');
    expect(
      planSummary({ ...plan, place: { name: 'Uludağ', kind: 'kayak', elevation: 1895 }, city: 'Bursa', plate: 16 })
    ).toBe('Uludağ (Bursa) · yarın · 12:00–15:00');
  });

  it('asistanı destekleyen veri kaynağını tanır', () => {
    expect(isAssistantApi({ askAssistant: async () => ({}) })).toBe(true);
    expect(isAssistantApi({ query: () => null })).toBe(false);
    expect(isAssistantApi(null)).toBe(false);
  });
});
