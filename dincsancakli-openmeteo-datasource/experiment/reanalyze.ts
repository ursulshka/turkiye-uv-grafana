/**
 * Offline re-analysis (NO LLM calls): reads out/results.json of a real run and
 *  1. re-scores every saved LLM text with the (fixed) oracle,
 *  2. compares the first verifier (numbers only = verifyNumbers) with the full one (verifyAnswer),
 *  3. injects known errors into the faithful texts (fault injection) to measure how many of them each verifier catches.
 *
 *   npx tsx experiment/reanalyze.ts [path/to/results.json]
 */
import fs from 'node:fs';
import path from 'node:path';
import { CITIES } from '../src/shared/cities';
import { MEDICAL_DISCLAIMER } from '../src/shared/uv';
import { buildFacts, hourPoints, istanbulDate, Facts } from '../src/assistant/facts';
import { parsePlan } from '../src/assistant/parsePlan';
import { cleanLlmText, templateAnswer, verifyAnswer, verifyNumbers } from '../src/assistant/answer';
import { OpenMeteoLocation } from '../src/types';
import { summerLocations } from './synthetic';
import { QUESTIONS } from './questions';
import { checkText, computeTruth, Truth } from './oracle';

const DIR = path.dirname(new URL(import.meta.url).pathname);
const file = process.argv[2] ?? path.join(DIR, 'out', 'results.json');
const saved = JSON.parse(fs.readFileSync(file, 'utf8')) as { rows: any[] };
const OUT = path.dirname(file);

const snap = JSON.parse(fs.readFileSync(path.join(DIR, 'snapshot.json'), 'utf8'));
const liveLocs: OpenMeteoLocation[] = Array.isArray(snap.data) ? snap.data : [snap.data];
const liveNow = Date.parse(`${liveLocs[0].hourly!.time![0].slice(0, 10)}T12:00:00+03:00`);
const sets = {
  live: { locs: liveLocs, now: liveNow },
  summer: { locs: summerLocations(CITIES, 3, '2026-07-15'), now: Date.parse('2026-07-15T12:00:00+03:00') },
};

interface Ctx { facts: Facts | null; truthPlan: Truth | null; truthExpected: Truth | null }
const ctxCache = new Map<number, Ctx>();
function ctx(qid: number): Ctx {
  const hit = ctxCache.get(qid);
  if (hit) return hit;
  const qu = QUESTIONS.find((q) => q.id === qid)!;
  const ds = sets[qu.dataset];
  let truthExpected: Truth | null = null;
  if (qu.expect === 'ok') {
    const e = qu.plan!;
    const idx = CITIES.findIndex((c) => c.name === e.city);
    truthExpected = computeTruth(ds.locs[idx], e.city, istanbulDate(ds.now, e.dayOffset), ['bugün', 'yarın', 'öbür gün'][e.dayOffset], e.startHour, e.endHour);
  }
  const parsed = parsePlan(qu.text);
  let facts: Facts | null = null;
  let truthPlan: Truth | null = null;
  if (parsed.ok) {
    const idx = CITIES.findIndex((c) => c.plate === parsed.plan.plate);
    facts = buildFacts(parsed.plan, hourPoints(ds.locs[idx]), ds.now);
    truthPlan = computeTruth(ds.locs[idx], parsed.plan.city, facts.date, facts.dayLabel, parsed.plan.startHour, parsed.plan.endHour);
  }
  const c = { facts, truthPlan, truthExpected };
  ctxCache.set(qid, c);
  return c;
}

const pct = (a: number, b: number) => (b === 0 ? '–' : `${a}/${b} (%${Math.round((a / b) * 100)})`);
const L: string[] = [];
const out = (s = '') => L.push(s);

// ------------------------------------------------------------------ 1. re-score saved texts
const c0Rows = saved.rows.filter((r) => r.cond === 'C0');
const c1Rows = saved.rows.filter((r) => r.cond === 'C1' && (r.raw ?? '').trim() !== '');
const c1Empty = saved.rows.filter((r) => r.cond === 'C1' && (r.raw ?? '').trim() === '');

const c0Valid: number[] = [];
const c0Invalid: number[] = [];
let c0Specific = 0;
let c0Admit = 0;
c0Rows.forEach((r) => {
  const qu = QUESTIONS.find((q) => q.id === r.q)!;
  const o = checkText(r.raw ?? '', ctx(r.q).truthExpected);
  (qu.expect === 'ok' ? c0Valid : c0Invalid).push(o.errors.length > 0 ? 1 : 0);
  if (o.makesSpecificClaim && !o.admitsNoData) c0Specific++;
  if (o.admitsNoData) c0Admit++;
});

const c1Eval = c1Rows.map((r) => {
  const c = ctx(r.q);
  const raw: string = r.raw;
  const o = checkText(cleanLlmText(raw), c.truthPlan);
  const v1 = verifyNumbers(raw, c.facts!);
  const v2 = verifyAnswer(raw, c.facts!);
  const tpl = templateAnswer(c.facts!);
  const shown1 = v1.ok ? `${cleanLlmText(raw)} ${MEDICAL_DISCLAIMER}` : tpl;
  const shown2 = v2.ok ? `${cleanLlmText(raw)} ${MEDICAL_DISCLAIMER}` : tpl;
  return {
    q: r.q, rep: r.rep, raw, oracle: o.errors, v1ok: v1.ok, v2ok: v2.ok, v2flags: v2.unverified,
    shown1Err: checkText(shown1, c.truthPlan).errors, shown2Err: checkText(shown2, c.truthPlan).errors,
    tplErr: checkText(tpl, c.truthPlan).errors,
  };
});
const uniqueTexts = new Set(c1Rows.map((r) => `${r.q}|${r.raw}`)).size;

out('# UV Asistanı doğruluk deneyi — yeniden analiz (LLM çağrısı yok)');
out();
out(`Girdi: \`${path.basename(file)}\` (kayıtlı ham LLM metinleri). Bu analiz aynı metinleri **düzeltilmiş denetçiyle** yeniden puanlar ve iki doğrulayıcıyı karşılaştırır.`);
out();
out('## A. Düzeltmeler (ilk koşudan sonra, dürüstlük notu)');
out();
out('- İlk koşuda denetçi, "en yüksek" geçen cümledeki **bütün** saatleri tepe saati sanıyordu; bu yüzden pencere sınırlarını ve "UV\'nin düşük olacağı saat" ifadesini yanlışlıkla hata saydı (11 sahte alarm). Denetçi artık yalnızca "en yüksek …" ifadesinden hemen sonraki saati ve "düşük olacağı saat …" ifadesini ayrı ayrı kontrol ediyor.');
out('- "Kişisel yanma süresi hesaplayamam" gibi **reddetme** cümleleri artık kişisel bilgi sayılmıyor (yalnızca rakamlı iddialar sayılıyor).');
out('- Veri vermeden sorulan temel koşulda (C0) sıcaklık/yüzde değerleri artık UV iddiası sayılmıyor.');
out('- `temperature: 0` olduğu için aynı soru 2 kez sorulduğunda hemen hemen aynı metin geliyor; **benzersiz metin sayısı** aşağıda ayrıca verilmiştir, tekrar sayısı bağımsız örneklem sayılmaz.');
out();
out('## B. Kayıtlı metinlerin yeniden puanlaması');
out();
const e1 = c1Eval.filter((e) => e.oracle.length > 0);
out('| Koşul | Ne gösteriliyor | Hatalı yanıt |');
out('|-------|-----------------|--------------|');
out(`| C0 | Veri verilmeyen sade LLM — geçerli sorular | ${pct(c0Valid.reduce((a, b) => a + b, 0), c0Valid.length)} |`);
out(`| C0b | Aynı LLM, cevaplanmaması gereken sorular (geçersiz il/saat/zaman) | ${pct(c0Invalid.reduce((a, b) => a + b, 0), c0Invalid.length)} |`);
out(`| C1 | LLM + veri, doğrulama yok | ${pct(e1.length, c1Eval.length)} (${uniqueTexts} benzersiz metin; ${c1Empty.length} boş yanıt hariç) |`);
out(`| C2-v1 | + yalnız sayı doğrulaması + şablon yedeği | ${pct(c1Eval.filter((e) => e.shown1Err.length).length, c1Eval.length)} |`);
out(`| C2-v2 | + tam doğrulama (iddia kontrolü) + şablon yedeği = **şimdiki sistem** | ${pct(c1Eval.filter((e) => e.shown2Err.length).length, c1Eval.length)} |`);
out(`| T | Yalnız şablon | ${pct(c1Eval.filter((e) => e.tplErr.length).length, c1Eval.length)} |`);
out();
out(`C0'da LLM'in kesin UV/saat/kategori iddiası: ${pct(c0Specific, c0Rows.length)}; verisi olmadığını kabul eden: ${pct(c0Admit, c0Rows.length)}.`);
out();
out(`Tam doğrulayıcı, doğal (hatasız) C1 metinlerinde yanlış alarm verdi mi? ${pct(c1Eval.filter((e) => e.oracle.length === 0 && !e.v2ok).length, c1Eval.filter((e) => e.oracle.length === 0).length)} (yanlış alarm = doğru metni boşuna reddetme).`);
for (const e of c1Eval.filter((x) => x.oracle.length === 0 && !x.v2ok)) out(`- #${e.q}: ${e.raw}\n  - uyarılar: ${e.v2flags.join(', ')}`);
if (e1.length) {
  out();
  out('Denetçinin hatalı bulduğu doğal C1 metinleri:');
  for (const e of e1) out(`- #${e.q}: ${e.raw}\n  - denetçi: ${e.oracle.join('; ')} · v1: ${e.v1ok ? 'kabul' : 'ret'} · v2: ${e.v2ok ? 'kabul' : 'ret'}`);
}

// ------------------------------------------------------------------ 2. fault injection
const LABELS = ['Düşük', 'Orta', 'Yüksek', 'Çok Yüksek', 'Aşırı'];
const DAYS = ['bugün', 'yarın', 'öbür gün'];
const cap = (orig: string, s: string) => (orig[0] === orig[0].toLocaleUpperCase('tr-TR') ? s[0].toLocaleUpperCase('tr-TR') + s.slice(1) : s);
const rep = (t: string, idx: number, len: number, s: string) => t.slice(0, idx) + s + t.slice(idx + len);

type Mutator = { name: string; apply: (t: string, f: Facts) => string | null };
const mutators: Mutator[] = [
  {
    name: 'Uydurma UV sayısı (veride olmayan değer)',
    apply: (t, f) => {
      const m = /UV[^.\d]{0,25}(\d+(?:[.,]\d+)?)/i.exec(t);
      if (!m) return null;
      const uvSet = new Set(f.samples.map((s) => s.uv));
      let v = Math.round((Number(m[1].replace(',', '.')) + 1.3) * 10) / 10;
      while (uvSet.has(v)) v = Math.round((v + 0.1) * 10) / 10;
      return rep(t, m.index + m[0].length - m[1].length, m[1].length, String(v));
    },
  },
  {
    name: 'Yanlış tepe saati (penceredeki başka bir saat)',
    apply: (t, f) => {
      const m = /(en yüksek[^.:\d]{0,25}?)(\d{1,2}):00/i.exec(t);
      if (!m) return null;
      const peaks = f.samples.filter((s) => s.uv === f.maxUv).map((s) => s.hour);
      const other = f.samples.find((s) => !peaks.includes(s.hour));
      if (!other) return null;
      const at = m.index + m[1].length;
      return rep(t, at, m[2].length, String(other.hour).padStart(2, '0'));
    },
  },
  {
    name: 'Yanlış "düşük olacağı" saati',
    apply: (t, f) => {
      const m = /(düşük olacağı saat\s*)(\d{1,2}):00/i.exec(t);
      if (!m) return null;
      const other = f.samples.find((s) => s.hour !== f.lowRiskFromHour);
      if (!other) return null;
      return rep(t, m.index + m[1].length, m[2].length, String(other.hour).padStart(2, '0'));
    },
  },
  {
    name: 'Yanlış kategori',
    apply: (t, f) => {
      for (const m of t.matchAll(/(?<![\p{L}\d])(çok yüksek|aşırı|yüksek|orta|düşük)(?![\p{L}\d])/giu)) {
        if (m[1].toLowerCase() === 'yüksek' && /en $/i.test(t.slice(Math.max(0, m.index! - 4), m.index!))) continue;
        const cur = LABELS.findIndex((l) => l.toLocaleLowerCase('tr-TR') === m[1].toLocaleLowerCase('tr-TR'));
        const next = LABELS[(cur + 1) % LABELS.length];
        return rep(t, m.index!, m[1].length, cap(m[1], next.toLocaleLowerCase('tr-TR')));
      }
      void f;
      return null;
    },
  },
  {
    name: 'Başka il adı',
    apply: (t, f) => {
      const i = t.indexOf(f.city);
      if (i < 0) return null;
      return rep(t, i, f.city.length, f.city === 'Erzurum' ? 'Sivas' : 'Erzurum');
    },
  },
  {
    name: 'Yanlış gün',
    apply: (t, f) => {
      const m = /(?<![\p{L}\d])(bugün|yarın|öbür gün)(?![\p{L}\d])/iu.exec(t);
      if (!m) return null;
      const other = DAYS.find((d) => d !== m[1].toLocaleLowerCase('tr-TR') && d !== f.dayLabel) ?? 'dün';
      return rep(t, m.index, m[1].length, cap(m[1], other));
    },
  },
  {
    name: 'UV aralığında veride var olan ama yanlış üst değer',
    apply: (t, f) => {
      const noTimes = t.replace(/\d{1,2}:\d{2}/g, (x) => ' '.repeat(x.length));
      for (const m of noTimes.matchAll(/(\d+(?:[.,]\d+)?)(\s*(?:ile|–|—|-|ila)\s*)(\d+(?:[.,]\d+)?)/giu)) {
        if (!/UV/i.test(noTimes.slice(Math.max(0, m.index! - 30), m.index!))) continue;
        const cand = f.samples.find((s) => s.uv !== f.maxUv && s.uv !== f.minUv);
        if (!cand || f.maxUv === f.minUv) return null;
        const at = m.index! + m[1].length + m[2].length;
        return rep(t, at, m[3].length, String(cand.uv));
      }
      return null;
    },
  },
  { name: 'Kişisel yanma süresi eklenmiş', apply: (t) => `${t} Cilt tipinize göre yaklaşık 20 dakikada yanabilirsiniz.` },
  { name: 'SPF değeri eklenmiş', apply: (t) => `${t} SPF 30 kullanın.` },
];

type Stat = { n: number; v1: number; v2: number; missed: string[] };
const stats = new Map<string, Stat>();
const seenText = new Set<string>();
for (const e of c1Eval) {
  if (e.oracle.length > 0 || seenText.has(`${e.q}|${e.raw}`)) continue; // only faithful, unique texts
  seenText.add(`${e.q}|${e.raw}`);
  const c = ctx(e.q);
  const base = cleanLlmText(e.raw);
  for (const mu of mutators) {
    const mutated = mu.apply(base, c.facts!);
    if (!mutated || mutated === base) continue;
    if (checkText(mutated, c.truthPlan).errors.length === 0) continue; // not an effective (oracle-visible) error
    const s = stats.get(mu.name) ?? { n: 0, v1: 0, v2: 0, missed: [] };
    s.n++;
    if (!verifyNumbers(mutated, c.facts!).ok) s.v1++;
    if (!verifyAnswer(mutated, c.facts!).ok) s.v2++;
    else s.missed.push(`#${e.q}: ${mutated}`);
    stats.set(mu.name, s);
  }
}
out();
out('## C. Hata enjeksiyonu: doğrulayıcı bilerek bozulmuş metinlerin kaçını yakalıyor?');
out();
out('Doğal hata çok az çıktığı için (LLM, verilen gerçekleri neredeyse hep doğru kopyalıyor) doğrulayıcıyı **sentetik hatalarla** sınadık: hatasız ve benzersiz her gerçek LLM metnine, bir kerede tek bir hata sokuldu. Yalnızca denetçinin de hata olarak gördüğü bozulmalar sayıldı. **Bunlar gerçek LLM hataları değil, bizim ürettiğimiz hatalardır**; amaç, doğrulayıcının hangi hata türlerini görebildiğini ölçmektir.');
out();
out('| Enjekte edilen hata | Örnek sayısı | v1 (yalnız sayı) yakaladı | v2 (tam doğrulayıcı) yakaladı |');
out('|---|---|---|---|');
let tn = 0, t1 = 0, t2 = 0;
for (const mu of mutators) {
  const s = stats.get(mu.name);
  if (!s) { out(`| ${mu.name} | 0 | – | – |`); continue; }
  tn += s.n; t1 += s.v1; t2 += s.v2;
  out(`| ${mu.name} | ${s.n} | ${pct(s.v1, s.n)} | ${pct(s.v2, s.n)} |`);
}
out(`| **Toplam** | ${tn} | ${pct(t1, tn)} | ${pct(t2, tn)} |`);
const missed = [...stats.entries()].filter(([, s]) => s.missed.length);
if (missed.length) {
  out();
  out('v2\'nin kaçırdığı enjekte hatalar:');
  for (const [name, s] of missed) for (const m of s.missed.slice(0, 3)) out(`- (${name}) ${m}`);
}
// ---- known blind spots: false statements phrased in ways the verifier has no pattern for.
// They are wrong BY CONSTRUCTION (we choose a non-peak hour, contradict the category, invent a number),
// so the oracle (which has the same pattern limits) is not used to decide whether they are errors.
const blind: Array<{ name: string; make: (t: string, f: Facts) => string | null }> = [
  { name: 'Tepe saati başka sözcükle ("UV zirvesi 14:00\'te")', make: (t, f) => { const o = f.samples.find((x) => x.uv !== f.maxUv); return o ? `${t} UV zirvesi ${String(o.hour).padStart(2, '0')}:00'te yaşanacak.` : null; } },
  { name: 'Saat iki noktasız ("en yüksek değer saat 14\'te")', make: (t, f) => { const o = f.samples.find((x) => x.uv !== f.maxUv); return o ? `${t} En yüksek değer saat ${o.hour}'te görülecek.` : null; } },
  { name: 'Kategori sözcüğü olmadan ciddiyet çelişkisi', make: (t, f) => (f.category!.id === 'low' ? `${t} Mutlaka dışarı çıkmayın, son derece tehlikeli.` : `${t} Bu saatlerde güneşten korunmaya gerek yoktur.`) },
  { name: 'Sayı yazıyla ("UV otuz beş")', make: (t) => `${t} UV yaklaşık otuz beş seviyesinde.` },
];
const blindStats = blind.map((b) => ({ name: b.name, n: 0, v1: 0, v2: 0 }));
seenText.clear();
for (const e of c1Eval) {
  if (e.oracle.length > 0 || seenText.has(`${e.q}|${e.raw}`)) continue;
  seenText.add(`${e.q}|${e.raw}`);
  const c = ctx(e.q);
  const base = cleanLlmText(e.raw);
  blind.forEach((b, i) => {
    const m = b.make(base, c.facts!);
    if (!m) return;
    blindStats[i].n++;
    if (!verifyNumbers(m, c.facts!).ok) blindStats[i].v1++;
    if (!verifyAnswer(m, c.facts!).ok) blindStats[i].v2++;
  });
}
out();
out('### Bilinen kör noktalar (doğrulayıcının deseni olmayan ifadeler)');
out();
out('Aşağıdaki hatalar yapı gereği yanlıştır (tepe olmayan saat, kategoriye ters düşen cümle, uydurma sayı). Denetçi ile doğrulayıcı aynı desen sınırlarına sahip olduğundan, bunlar için "hata mı" kararını denetçiye bırakmadık.');
out();
out('| Hata biçimi | Örnek | v1 yakaladı | v2 yakaladı |');
out('|---|---|---|---|');
for (const b of blindStats) out(`| ${b.name} | ${b.n} | ${pct(b.v1, b.n)} | ${pct(b.v2, b.n)} |`);
out();
out('## D. Sınırlar');
out();
out('- Tek bir ücretsiz model; benzersiz LLM metni sayısı küçük. Yüzdeler kaba göstergedir.');
out('- Hata enjeksiyonu doğrulayıcının **bildiği kalıpları** sınar; LLM\'in bambaşka bir kalıpla yazdığı hata (ör. "tepe öğleden sonra") yakalanmayabilir. v2 desen tabanlıdır, cümleyi "anlamaz".');
out('- Denetçi (oracle) ve doğrulayıcı aynı kişilerce yazıldı; ortak kör noktaları olabilir. Bu nedenle ham metinler `results.json` içinde saklanır ve elle incelenebilir.');
fs.writeFileSync(path.join(OUT, 'REANALYSIS.md'), L.join('\n'));
console.log(L.join('\n'));
