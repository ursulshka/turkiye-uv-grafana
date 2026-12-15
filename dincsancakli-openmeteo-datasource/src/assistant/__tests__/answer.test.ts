import { buildFacts, hourPoints, istanbulDate } from '../facts';
import { templateAnswer, verifyAnswer, verifyNumbers } from '../answer';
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

describe('verifyAnswer (claims, not only numbers)', () => {
  const f = buildFacts(plan(), points, NOW); // Antalya, yarın 12-15: UV 2.3-4.5, peak 12:00, Orta, low from 15:00
  const good = 'Antalya, yarın 12:00-15:00 arası UV 2,3 ile 4,5 arasında, kategori Orta. En yüksek değer 12:00\'de, UV\'nin düşük olacağı saat 15:00.';

  it('accepts a faithful answer and the template', () => {
    expect(verifyAnswer(good, f)).toEqual({ ok: true, unverified: [] });
    expect(verifyAnswer(templateAnswer(f), f).ok).toBe(true);
  });

  it.each([
    ['wrong peak hour (an hour that exists in the window)', good.replace("12:00'de", "14:00'te"), 'en yüksek saat 14:00'],
    ['wrong low-risk hour', good.replace('saat 15:00', 'saat 13:00'), 'düşük UV saati 13:00'],
    ['wrong category', good.replace('kategori Orta', 'kategori Yüksek'), 'kategori "yüksek"'],
    ['another province', good.replace('Antalya', 'İzmir'), 'il İzmir'],
    ['another day', good.replace('yarın', 'bugün'), 'gün "bugün"'],
    ['range with an existing value as the maximum', good.replace('2,3 ile 4,5', '2,3 ile 3'), 'UV aralığı 2,3–3'],
    ['SPF value', good + ' SPF 30 kullanın.', 'SPF değeri'],
    ['burn time', good + ' Yaklaşık 20 dakikada yanabilirsiniz.', 'dakika / yanma süresi'],
  ])('rejects %s', (_name, text, flag) => {
    const v = verifyAnswer(text, f);
    expect(v.ok).toBe(false);
    expect(v.unverified).toContain(flag);
  });

  it('the old number-only check misses the claim errors (why the full verifier exists)', () => {
    expect(verifyNumbers(good.replace('kategori Orta', 'kategori Yüksek'), f).ok).toBe(true);
    expect(verifyNumbers(good.replace('Antalya', 'İzmir'), f).ok).toBe(true);
  });

  it('does not treat "en yüksek" as a category', () => {
    expect(verifyAnswer('Antalya, yarın UV 2,3 ile 4,5 arasında, kategori Orta. En yüksek değer 12:00.', f).ok).toBe(true);
  });
});
