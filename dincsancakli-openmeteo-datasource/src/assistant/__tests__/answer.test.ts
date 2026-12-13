import { buildFacts, hourPoints, istanbulDate } from '../facts';
import { templateAnswer, verifyAnswer } from '../answer';
import { fakeLocations } from '../../test-utils/fixtures';
import { CITIES } from '../../shared/cities';
import { MEDICAL_DISCLAIMER } from '../../shared/uv';

// 2026-12-13 12:00 Istanbul = 09:00Z. Fixture: UV peaks 4.5 at 12:00, 0 at night, decreasing 0.75/hour.
const NOW = Date.UTC(2026, 11, 13, 9);
const antalya = CITIES.find((c) => c.plate === 7)!;
const points = hourPoints(fakeLocations([antalya], 2)[0]);
const plan = (over = {}) => ({ city: 'Antalya', plate: 7, dayOffset: 1, startHour: 12, endHour: 15, assumptions: [], ...over });

describe('istanbulDate', () => {
  it('uses Turkish local date even late in the UTC evening', () => {
    expect(istanbulDate(Date.UTC(2026, 11, 13, 22, 30))).toBe('2026-12-14');
    expect(istanbulDate(NOW, 1)).toBe('2026-12-14');
  });
});

describe('buildFacts', () => {
  it('summarises the window (min, max, peak, category, low-risk hour)', () => {
    const f = buildFacts(plan(), points, NOW);
    expect(f.date).toBe('2026-12-14');
    expect(f.dayLabel).toBe('yarın');
    expect(f.samples.map((s) => s.hour)).toEqual([12, 13, 14, 15]);
    expect(f.maxUv).toBe(4.5);
    expect(f.minUv).toBe(2.3);
    expect(f.peakHour).toBe(12);
    expect(f.category?.id).toBe('moderate');
    // fixture: uv >= 3 until 14:00 (3.0), 15:00 is 2.3 -> low from 15
    expect(f.lowRiskFromHour).toBe(15);
  });
  it('reports no data when the day is outside the response', () => {
    expect(buildFacts(plan({ dayOffset: 2 }), points, NOW).noData).toBe(true);
  });
  it('reports no data when all values are null', () => {
    const nulls = hourPoints(fakeLocations([antalya], 2, () => null)[0]);
    expect(buildFacts(plan(), nulls, NOW).noData).toBe(true);
  });
});

describe('templateAnswer', () => {
  it('writes category, general advice and the medical disclaimer', () => {
    const text = templateAnswer(buildFacts(plan(), points, NOW));
    expect(text).toContain('Antalya, yarın 12:00–15:00 arası UV 2,3–4,5 (Orta)');
    expect(text).toContain('DSÖ genel önerisi');
    expect(text).toContain('15:00 ve sonrasında Düşük');
    expect(text.endsWith(MEDICAL_DISCLAIMER)).toBe(true);
  });
  it('says "veri yok" when there is no data', () => {
    const text = templateAnswer(buildFacts(plan({ dayOffset: 2 }), points, NOW));
    expect(text).toMatch(/verisi yok/);
    expect(text).toContain(MEDICAL_DISCLAIMER);
  });
  it('never contains personal dose / burn-time advice', () => {
    const text = templateAnswer(buildFacts(plan(), points, NOW)).toLowerCase();
    expect(text).not.toMatch(/dakika|cilt tipi|yanar/);
  });
});

describe('verifyAnswer (hallucination check)', () => {
  const facts = buildFacts(plan(), points, NOW);
  it('accepts text that only uses numbers from the facts', () => {
    expect(verifyAnswer('Yarın 12:00-15:00 arası UV 2,3–4,5, en yüksek 12:00 civarında. 15:00 sonrası düşük.', facts)).toEqual({
      ok: true,
      unverified: [],
    });
  });
  it('flags an invented UV value', () => {
    expect(verifyAnswer('Yarın UV 9 olacak.', facts)).toEqual({ ok: false, unverified: ['9'] });
  });
  it('flags an invented hour and minutes other than 00', () => {
    const r = verifyAnswer('En yüksek UV saat 13:00 değil 16:00 ve 12:30 civarında.', facts);
    expect(r.ok).toBe(false);
    expect(r.unverified).toEqual(expect.arrayContaining(['16:00', '12:30']));
  });
  it('flags bare invented numbers but not hours of the window', () => {
    expect(verifyAnswer('12 ile 15 arasında 42 kişi.', facts).unverified).toEqual(['42']);
  });
  it('accepts text with no numbers', () => {
    expect(verifyAnswer('Güneş kremi ve şapka önerilir.', facts).ok).toBe(true);
  });
});
