import { findLocations, parsePlan } from '../parsePlan';
import { buildFacts, hourPoints } from '../facts';
import { finalLlmAnswer, placeNote, templateAnswer, verifyAnswer } from '../answer';
import { fakeLocations } from '../../test-utils/fixtures';
import { CITIES } from '../../shared/cities';
import { PLACES } from '../../shared/places';
import { MEDICAL_DISCLAIMER } from '../../shared/uv';

const plan = (q: string) => {
  const r = parsePlan(q);
  if (!r.ok) {
    throw new Error(`anlaşılmadı: ${q} (${r.reason})`);
  }
  return r.plan;
};

describe('yerler: semt, sahil, kayak merkezi, yayla, dağ, turistik yer', () => {
  it.each([
    ["Yarın 12-15 arası Taksim'e gideceğim", 'İstanbul', 'Taksim'],
    ["Bugün Sultanahmet'te gezeceğiz", 'İstanbul', 'Sultanahmet'],
    ["Bağdat Caddesi'nde yürüyeceğim bugün 14-16", 'İstanbul', 'Bağdat Caddesi'],
    ["Yarın Kızılay'da buluşuyoruz", 'Ankara', 'Kızılay'],
    ["Bugün Uludağ'da kayak yapacağım", 'Bursa', 'Uludağ'],
    ["Yarın sabah Palandöken'e çıkacağız", 'Erzurum', 'Palandöken'],
    ["Yarın Ölüdeniz'de denize gireceğim", 'Muğla', 'Ölüdeniz'],
    ["Abant Gölü'nde piknik yapacağız yarın öğlen", 'Bolu', 'Abant Gölü'],
    ["Ayder Yaylası'ndayım bugün", 'Rize', 'Ayder Yaylası'],
    ["Kapadokya'da balon turu yarın sabah", 'Nevşehir', 'Kapadokya'],
    ["Efes'i gezeceğiz yarın", 'İzmir', 'Efes'],
    ["Ağrı Dağı'na tırmanacağız yarın", 'Ağrı', 'Ağrı Dağı'],
    ['pamukkalede yarin 11-14 arasi', 'Denizli', 'Pamukkale'],
  ])('%s -> %s / %s', (q, city, place) => {
    const p = plan(q);
    expect(p.city).toBe(city);
    expect(p.place?.name).toBe(place);
    expect(p.assumptions[0]).toBe(`${place}, ${city} ilinde: ${city} il merkezinin UV tahmini kullanıldı.`);
  });

  it('günlük kelimeyle karışan adlar yalnızca büyük harfle yer sayılır', () => {
    expect(parsePlan('kemerimi takıp çıkacağım').ok).toBe(false);
    expect(parsePlan('bebek bakıcısıyla parktayız').ok).toBe(false);
    expect(parsePlan("kaş'ta tatildeyim").ok).toBe(false);
    expect(plan("Yarın 10-13 arası Kaş'ta tatildeyim").place?.name).toBe('Kaş');
    expect(plan("KEMER'DE olacağım yarın").place?.name).toBe('Kemer');
  });

  it('yer ile il birlikte geçerse ilk bahsedilen kullanılır ve kartta yazar', () => {
    const p = plan("Yarın İstanbul'dan Uludağ'a gideceğim");
    expect(p.city).toBe('İstanbul');
    expect(p.place).toBeUndefined();
    expect(p.assumptions).toContain('Birden fazla yer geçti, ilk bahsedilen (İstanbul) kullanıldı.');
  });

  it('aynı ildeki yer ve il adı çakışma sayılmaz', () => {
    const p = plan("Bugün Bursa'da, Uludağ'da olacağım");
    expect(p.assumptions.some((a) => a.startsWith('Birden fazla'))).toBe(false);
  });

  it('"Ağrı Dağı" "Ağrı" ilinden önce eşleşir (uzun ad kazanır)', () => {
    expect(findLocations("Ağrı Dağı'na gideceğim")[0].place?.name).toBe('Ağrı Dağı');
  });

  it('il adı içeren eski sorular aynen çalışır', () => {
    const p = plan("Yarın 12-15 arası Antalya'da olacağım");
    expect(p.city).toBe('Antalya');
    expect(p.place).toBeUndefined();
    expect(parsePlan("Mars'ta UV kaç?")).toEqual({ ok: false, reason: 'no_city' });
  });

  it('yer listesinde her yerin ili geçerli ve adlar tekil', () => {
    const plates = new Set(CITIES.map((c) => c.plate));
    expect(PLACES.every((p) => plates.has(p.plate))).toBe(true);
    expect(new Set(PLACES.map((p) => p.name)).size).toBe(PLACES.length);
  });
});

describe('yer notu (kodla yazılır, LLM yazmaz)', () => {
  // 2026-12-13 12:00 Istanbul
  const NOW = Date.UTC(2026, 11, 13, 9);
  const bursa = CITIES.find((c) => c.plate === 16)!;
  const facts = (q: string) => buildFacts(plan(q), hourPoints(fakeLocations([bursa], 2)[0]), NOW);

  it('kayak merkezinde rakım farkına göre DSÖ yüzdesi ve kar yansıması', () => {
    const f = facts("Yarın 12-15 arası Uludağ'da kayak yapacağım");
    const note = placeNote(f);
    // Uludağ ~1.895 m, Bursa merkezi 131 m -> +1.764 m -> %18–21
    expect(note).toContain('Uludağ yaklaşık 1.895 m yükseklikte');
    expect(note).toContain('~1.764 m yukarıda');
    expect(note).toContain('%18–21');
    expect(note).toContain("Kar, UV'nin %80'e kadarını yansıtabilir.");
    const t = templateAnswer(f);
    expect(t.startsWith('Uludağ (Bursa), yarın 12:00–15:00 arası UV')).toBe(true);
    expect(t.endsWith(MEDICAL_DISCLAIMER)).toBe(true);
  });

  it('sahilde kum/deniz yansıması, semtte not yok', () => {
    expect(placeNote(facts("Yarın Ölüdeniz'de olacağım"))).toContain('kuru kum ~%15');
    expect(placeNote(facts("Yarın Taksim'e gideceğim"))).toBe('');
  });

  it('LLM metni doğrulandıktan sonra not ve uyarı kodla eklenir; doğrulayıcı not sayılarını görmez', () => {
    const f = facts("Yarın 12-15 arası Uludağ'da kayak yapacağım");
    const llm = `Uludağ için yarın 12:00–15:00 arası UV ${String(f.minUv).replace('.', ',')}–${String(f.maxUv).replace('.', ',')}.`;
    expect(verifyAnswer(llm, f).ok).toBe(true);
    const out = finalLlmAnswer(llm, f);
    expect(out).toContain('%18–21');
    expect(out.endsWith(MEDICAL_DISCLAIMER)).toBe(true);
  });
});
