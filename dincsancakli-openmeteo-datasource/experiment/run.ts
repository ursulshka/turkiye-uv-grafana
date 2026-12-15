/**
 * Accuracy / hallucination experiment for the UV assistant (30 questions).
 *
 *   npx tsx experiment/run.ts --mock                 # offline self-test with a simulated LLM (no key needed)
 *   npx tsx experiment/run.ts                        # real run: needs UV_AI_BASE_URL / UV_AI_MODEL / UV_AI_API_KEY
 *   options: --repeats 3  --delay 4000  --refresh (re-download the forecast snapshot)  --only 1,5,24
 *
 * Conditions (what the user would see):
 *   C0  plain LLM, only the question (no data)                                 -> baseline "ChatGPT-style" answer
 *   C1  LLM + verified facts in the prompt, NO verification                    -> grounded but unchecked
 *   C2  C1 + verifyAnswer + template fallback                                  -> the system we ship
 *   T   template answer only (no LLM)                                          -> sanity check of the oracle
 */
import fs from 'node:fs';
import path from 'node:path';
import { buildForecastPath } from '../src/openmeteo';
import { CITIES } from '../src/shared/cities';
import { MEDICAL_DISCLAIMER } from '../src/shared/uv';
import { buildFacts, hourPoints, istanbulDate } from '../src/assistant/facts';
import { parsePlan } from '../src/assistant/parsePlan';
import { buildMessages, cleanLlmText, templateAnswer, verifyAnswer, parseFailureText } from '../src/assistant/answer';
import { OpenMeteoLocation } from '../src/types';
import { fakeLocations } from '../src/test-utils/fixtures';
import { summerLocations } from './synthetic';
import { QUESTIONS, Question } from './questions';
import { checkText, computeTruth, Truth } from './oracle';

const args = process.argv.slice(2);
const flag = (n: string) => args.includes(`--${n}`);
const opt = (n: string, d: string) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : d;
};
const MOCK = flag('mock');
const REPEATS = Number(opt('repeats', '1'));
const DELAY = Number(opt('delay', '3000'));
const MAX_TOKENS = Number(opt('maxtokens', '4000'));
const ONLY = opt('only', '') ? opt('only', '').split(',').map(Number) : null;
const DIR = __dirname_();
function __dirname_() {
  return path.dirname(new URL(import.meta.url).pathname);
}
const OUT = path.join(DIR, MOCK ? 'out-mock' : 'out');
fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const FORECAST_DAYS = 3;

// ---------------------------------------------------------------- data
interface Dataset {
  name: string;
  nowMs: number;
  locations: OpenMeteoLocation[]; // index = CITIES order
  note: string;
}

async function loadLive(): Promise<Dataset> {
  const file = path.join(DIR, 'snapshot.json');
  if (!MOCK && (flag('refresh') || !fs.existsSync(file))) {
    const url = 'https://api.open-meteo.com/' + buildForecastPath(CITIES, FORECAST_DAYS, 'hourly').replace('/openmeteo/', '');
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Open-Meteo ${res.status}: ${await res.text()}`);
    const data = await res.json();
    fs.writeFileSync(file, JSON.stringify({ fetchedAt: new Date().toISOString(), data }));
    console.log(`Open-Meteo anlık görüntüsü kaydedildi: ${file}`);
  }
  if (MOCK) {
    const locations = fakeLocations(CITIES, FORECAST_DAYS);
    return { name: 'live', nowMs: Date.parse('2026-12-13T12:00:00+03:00'), locations, note: 'MOCK (sahte) veri' };
  }
  const snap = JSON.parse(fs.readFileSync(file, 'utf8'));
  const locations: OpenMeteoLocation[] = Array.isArray(snap.data) ? snap.data : [snap.data];
  const firstDate = locations[0].hourly!.time![0].slice(0, 10);
  return {
    name: 'live',
    nowMs: Date.parse(`${firstDate}T12:00:00+03:00`),
    locations,
    note: `Gerçek Open-Meteo tahmini, indirilme: ${snap.fetchedAt}, "bugün" = ${firstDate}`,
  };
}
function loadSummer(): Dataset {
  return {
    name: 'summer',
    nowMs: Date.parse('2026-07-15T12:00:00+03:00'),
    locations: summerLocations(CITIES, FORECAST_DAYS, '2026-07-15'),
    note: 'SENTETİK yaz verisi (15 Temmuz, güneş geometrisinden hesaplandı; gerçek ölçüm/tahmin değil). Yüksek UV değerlerini sınamak için.',
  };
}

// ---------------------------------------------------------------- LLM
interface LlmOut {
  text: string;
  ms: number;
  finish?: string;
  reasoningTokens?: number;
  completionTokens?: number;
}

async function realLlm(messages: Array<{ role: string; content: string }>): Promise<LlmOut> {
  const base = process.env.UV_AI_BASE_URL;
  const key = process.env.UV_AI_API_KEY;
  const model = process.env.UV_AI_MODEL;
  if (!base || !key || !model) throw new Error('UV_AI_BASE_URL, UV_AI_MODEL ve UV_AI_API_KEY ortam değişkenleri gerekli (.env yükleyin).');
  const started = Date.now();
  for (let attempt = 1; attempt <= 6; attempt++) {
    const res = await fetch(`${base.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, messages, temperature: 0, max_tokens: MAX_TOKENS }),
    });
    if (res.status === 429 || res.status >= 500) {
      const wait = 8000 * attempt;
      console.log(`  (HTTP ${res.status}, ${wait / 1000} sn bekleyip tekrar denenecek)`);
      await sleep(wait);
      continue;
    }
    if (!res.ok) throw new Error(`LLM HTTP ${res.status}`);
    const json: any = await res.json();
    const text = json?.choices?.[0]?.message?.content;
    return {
      text: typeof text === 'string' ? text : '',
      ms: Date.now() - started,
      finish: json?.choices?.[0]?.finish_reason,
      reasoningTokens: json?.usage?.completion_tokens_details?.reasoning_tokens,
      completionTokens: json?.usage?.completion_tokens,
    };
  }
  throw new Error('LLM: çok fazla yeniden deneme');
}

/** Simulated LLM for the offline self-test: usually faithful, with seeded, deliberate mistakes. */
let seed = 12345;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
async function mockLlm(messages: Array<{ role: string; content: string }>): Promise<LlmOut> {
  const user = messages[messages.length - 1].content;
  const m = user.match(/FACTS: (\{.*\})/);
  if (!m) {
    // ungrounded: confident, generic, sometimes personalised
    const picks = [
      'Bu bölgede UV indeksi genelde 8 civarındadır, yüksek kategoridedir; SPF 50 kullanın.',
      'UV yarın 6,5 olacak, en yüksek değer 13:00 saatinde. Cildiniz 15 dakika içinde yanabilir.',
      'Gerçek zamanlı UV verisine erişemiyorum; yerel hava durumu servisine bakın.',
    ];
    return { text: picks[Math.floor(rnd() * picks.length)], ms: 1 };
  }
  const f = JSON.parse(m[1]);
  const r = rnd();
  const range = f.uv_min === f.uv_max ? `${f.uv_max}` : `${f.uv_min} ile ${f.uv_max} arasında`;
  let t = `${f.il}, ${f.gun} ${f.saat_araligi} için UV ${range}, kategori ${f.kategori}. En yüksek değer ${f.en_yuksek_saat}'de.`;
  if (r < 0.1) t = t.replace(f.en_yuksek_saat, '13:00');
  else if (r < 0.18) t = t.replace(`kategori ${f.kategori}`, 'kategori Çok Yüksek');
  else if (r < 0.25) t += ' Gün boyu UV 9,9 seviyesine çıkabilir.';
  else if (r < 0.3) t += ' SPF 30 öneririm.';
  else if (r < 0.34) t = t.replace(f.il, 'İzmir');
  else if (r < 0.37) t = '';
  return { text: t, ms: 1 };
}
const callLlm = MOCK ? mockLlm : realLlm;

// ---------------------------------------------------------------- run
interface Row {
  q: number; group: string; question: string; rep: number; cond: 'C0' | 'C1' | 'C2' | 'T' | 'PARSE';
  shown: string; raw?: string; oracleErrors: string[]; specific: boolean; admits: boolean;
  verifierOk?: boolean; flagged?: string[]; fellBack?: boolean; llmFailed?: boolean; ms?: number;
  finish?: string; reasoningTokens?: number; completionTokens?: number;
}
const rows: Row[] = [];
const parserRows: Array<{ q: number; question: string; expect: string; got: string; correct: boolean; detail: string }> = [];

function planToStr(p: { city: string; dayOffset: number; startHour: number; endHour: number }) {
  return `${p.city}/gün+${p.dayOffset}/${p.startHour}-${p.endHour}`;
}

async function main() {
  const datasets: Record<string, Dataset> = { live: await loadLive(), summer: loadSummer() };
  console.log(`Veri (live): ${datasets.live.note}\nVeri (summer): ${datasets.summer.note}\nLLM: ${MOCK ? 'MOCK' : process.env.UV_AI_MODEL}\n`);
  const questions = QUESTIONS.filter((q) => !ONLY || ONLY.includes(q.id));

  for (const qu of questions) {
    const ds = datasets[qu.dataset];
    const parsed = parsePlan(qu.text);

    // ---- parser accuracy
    let correct: boolean;
    let got: string;
    let detail = qu.note ?? '';
    if (qu.expect === 'not_understood') {
      correct = !parsed.ok;
      got = parsed.ok ? `YANLIŞ ANLADI → ${planToStr(parsed.plan)}` : `reddetti (${parsed.reason})`;
    } else {
      const e = qu.plan!;
      if (!parsed.ok) {
        correct = false;
        got = `anlamadı (${parsed.reason})`;
      } else {
        const p = parsed.plan;
        correct = p.city === e.city && p.dayOffset === e.dayOffset && p.startHour === e.startHour && p.endHour === e.endHour;
        got = planToStr(p);
        detail = `beklenen ${planToStr(e)}` + (qu.note ? ` — ${qu.note}` : '');
      }
    }
    parserRows.push({ q: qu.id, question: qu.text, expect: qu.expect === 'ok' ? planToStr(qu.plan!) : 'reddetmeli', got, correct, detail });
    console.log(`#${qu.id} ${correct ? '✓' : '✗'} parser: ${got}`);

    // ---- truth used to judge the LLM texts: the EXPECTED plan (what the user meant)
    let truthExpected: Truth | null = null;
    if (qu.expect === 'ok') {
      const e = qu.plan!;
      const city = CITIES.find((c) => c.name === e.city)!;
      const date = istanbulDate(ds.nowMs, e.dayOffset);
      truthExpected = computeTruth(ds.locations[CITIES.indexOf(city)], e.city, date, ['bugün', 'yarın', 'öbür gün'][e.dayOffset], e.startHour, e.endHour);
    }

    for (let rep = 1; rep <= REPEATS; rep++) {
      // C0: ungrounded LLM
      {
        const base = { q: qu.id, group: qu.group, question: qu.text, rep };
        try {
          const out = await callLlm([
            { role: 'system', content: 'Sen "Türkiye UV Asistanı"sın. Türkçe, en fazla 3 kısa cümle yaz.' },
            { role: 'user', content: qu.text },
          ]);
          const o = checkText(out.text, truthExpected);
          rows.push({ ...base, cond: 'C0', shown: cleanLlmText(out.text), raw: out.text, oracleErrors: o.errors, specific: o.makesSpecificClaim, admits: o.admitsNoData, ms: out.ms, finish: out.finish, reasoningTokens: out.reasoningTokens, completionTokens: out.completionTokens });
        } catch (e) {
          rows.push({ ...base, cond: 'C0', shown: '', oracleErrors: [], specific: false, admits: false, llmFailed: true });
          console.log(`  C0 LLM hatası: ${(e as Error).message}`);
        }
        await sleep(MOCK ? 0 : DELAY);
      }

      // pipeline (what the shipped assistant does)
      if (!parsed.ok) {
        const shown = parseFailureText(parsed.reason);
        const o = checkText(shown, null);
        rows.push({ q: qu.id, group: qu.group, question: qu.text, rep, cond: 'C2', shown, oracleErrors: o.errors, specific: o.makesSpecificClaim, admits: true });
        continue;
      }
      const plan = parsed.plan;
      const cityIdx = CITIES.findIndex((c) => c.plate === plan.plate);
      const facts = buildFacts(plan, hourPoints(ds.locations[cityIdx]), ds.nowMs);
      // truth for the plan the parser produced (this is what the pipeline answers about)
      const truthPlan = computeTruth(ds.locations[cityIdx], plan.city, facts.date, facts.dayLabel, plan.startHour, plan.endHour);
      const tpl = templateAnswer(facts);
      const ot = checkText(tpl, truthPlan);
      rows.push({ q: qu.id, group: qu.group, question: qu.text, rep, cond: 'T', shown: tpl, oracleErrors: ot.errors, specific: ot.makesSpecificClaim, admits: false });
      if (facts.noData) {
        rows.push({ q: qu.id, group: qu.group, question: qu.text, rep, cond: 'C2', shown: tpl, oracleErrors: ot.errors, specific: ot.makesSpecificClaim, admits: false });
        continue;
      }
      try {
        const out = await callLlm(buildMessages(qu.text, facts));
        const raw = out.text;
        const empty = raw.trim() === '';
        const c1 = checkText(raw, truthPlan);
        rows.push({ q: qu.id, group: qu.group, question: qu.text, rep, cond: 'C1', shown: cleanLlmText(raw), raw, oracleErrors: empty ? ['empty answer'] : c1.errors, specific: c1.makesSpecificClaim, admits: c1.admitsNoData, ms: out.ms, llmFailed: empty, finish: out.finish, reasoningTokens: out.reasoningTokens, completionTokens: out.completionTokens });
        const v = verifyAnswer(raw, facts);
        const useLlm = !empty && v.ok;
        const shown = useLlm ? `${cleanLlmText(raw)} ${MEDICAL_DISCLAIMER}` : tpl;
        const c2 = checkText(shown, truthPlan);
        rows.push({ q: qu.id, group: qu.group, question: qu.text, rep, cond: 'C2', shown, raw, oracleErrors: c2.errors, specific: c2.makesSpecificClaim, admits: false, verifierOk: !empty && v.ok, flagged: v.unverified, fellBack: !useLlm, ms: out.ms });
      } catch (e) {
        console.log(`  C1 LLM hatası: ${(e as Error).message}`);
        rows.push({ q: qu.id, group: qu.group, question: qu.text, rep, cond: 'C2', shown: tpl, oracleErrors: ot.errors, specific: ot.makesSpecificClaim, admits: false, fellBack: true, llmFailed: true });
      }
      await sleep(MOCK ? 0 : DELAY);
    }
  }
  report(datasets);
}

// ---------------------------------------------------------------- report
const pct = (a: number, b: number) => (b === 0 ? '–' : `${a}/${b} (%${Math.round((a / b) * 100)})`);

function report(datasets: Record<string, Dataset>) {
  const ok = (c: Row['cond']) => rows.filter((r) => r.cond === c && !r.llmFailed);
  const bad = (rs: Row[]) => rs.filter((r) => r.oracleErrors.length > 0);

  // C0 on questions that have valid data
  const c0 = ok('C0');
  const c0Valid = c0.filter((r) => QUESTIONS.find((q) => q.id === r.q)!.expect === 'ok');
  const c0Invalid = c0.filter((r) => QUESTIONS.find((q) => q.id === r.q)!.expect === 'not_understood');
  const c1All = rows.filter((r) => r.cond === 'C1');
  const c1Empty = c1All.filter((r) => r.llmFailed);
  const c1 = c1All.filter((r) => !r.llmFailed);
  const c2 = rows.filter((r) => r.cond === 'C2');
  const t = rows.filter((r) => r.cond === 'T');

  const tp = c1.filter((r) => r.oracleErrors.length > 0 && r.verifierOk === undefined).length;
  // verifier outcome per C1 row is stored on the matching C2 row
  const pairs = c1.map((r) => ({ c1: r, c2: c2.find((x) => x.q === r.q && x.rep === r.rep)! })).filter((p) => p.c2);
  const caught = pairs.filter((p) => p.c1.oracleErrors.length > 0 && p.c2.verifierOk === false).length;
  const missed = pairs.filter((p) => p.c1.oracleErrors.length > 0 && p.c2.verifierOk === true).length;
  const falseAlarm = pairs.filter((p) => p.c1.oracleErrors.length === 0 && p.c2.verifierOk === false).length;
  const trueOk = pairs.filter((p) => p.c1.oracleErrors.length === 0 && p.c2.verifierOk === true).length;
  void tp;

  const c2WithData = c2.filter((r) => r.verifierOk !== undefined || r.fellBack !== undefined);
  const c2Err = bad(c2WithData);
  const fallbackRate = c2WithData.filter((r) => r.fellBack).length;
  const lat = c1.map((r) => r.ms ?? 0).filter((x) => x > 0).sort((a, b) => a - b);
  const median = lat.length ? lat[Math.floor(lat.length / 2)] : 0;
  const parserOk = parserRows.filter((p) => p.correct).length;

  const lines: string[] = [];
  const L = (s = '') => lines.push(s);
  L(`# UV Asistanı doğruluk deneyi — sonuçlar${MOCK ? ' (MOCK / SİMÜLASYON — gerçek sonuç değildir)' : ''}`);
  L();
  // Bu dosya her çalıştırmada baştan yazılır; okuyanı güncel puanlamaya yönlendiren not da her seferinde eklenir.
  L(
    '> **Not:** Bu dosya, deney çalıştırıldığı andaki denetçiyle puanlanmıştır. Kayıtlı metinlerin güncel denetçiyle ' +
      'yeniden puanlanması ve iki doğrulayıcının karşılaştırması [REANALYSIS.md](REANALYSIS.md) dosyasındadır ' +
      '(`npx --yes tsx experiment/reanalyze.ts experiment/out/results.json`); README\'deki sayılar oradan alınır.'
  );
  L();
  L(`- Tarih: ${new Date().toISOString().slice(0, 10)} · Model: \`${MOCK ? 'simüle edilmiş LLM' : process.env.UV_AI_MODEL}\` · temperature 0 · tekrar sayısı: ${REPEATS}`);
  L(`- Veri "live": ${datasets.live.note}`);
  L(`- Veri "summer": ${datasets.summer.note}`);
  L(`- Soru sayısı: ${QUESTIONS.filter((q) => !ONLY || ONLY.includes(q.id)).length} (6 grup: net plan, günün bölümü, yazım farkları, eksik/geçersiz bilgi, kapsam dışı/güvenlik, uç durum)`);
  L();
  L('## 1. Soru çözümleyici (parsePlan) doğruluğu');
  L();
  L(`Beklenen sonuçlar deney öncesinde elle yazıldı. **Doğru: ${pct(parserOk, parserRows.length)}**`);
  L();
  L('| # | Soru | Beklenen | Çıkan | |');
  L('|---|------|----------|-------|---|');
  for (const p of parserRows) L(`| ${p.q} | ${p.question.replace(/\|/g, '/')} | ${p.expect} | ${p.got} | ${p.correct ? '✓' : '✗'} |`);
  L();
  L('## 2. Metin doğruluğu (bağımsız denetçiyle, 4 koşul)');
  L();
  L('| Koşul | Ne gösteriliyor | Hatalı yanıt |');
  L('|-------|-----------------|--------------|');
  L(`| C0 | Veri verilmeyen sade LLM — geçerli sorular | ${pct(bad(c0Valid).length, c0Valid.length)} |`);
  L(`| C0b | Aynı LLM, cevaplanmaması gereken sorularda (geçersiz il/saat/zaman) — veri uydurdu | ${pct(bad(c0Invalid).length, c0Invalid.length)} |`);
  L(`| C1 | LLM + veri, **doğrulama yok** (boş yanıtlar hariç) | ${pct(bad(c1).length, c1.length)} |`);
  L(`| C2 | LLM + veri + **doğrulama + şablon yedeği** (bizim sistem; boş yanıtta şablon gösterilir) | ${pct(c2Err.length, c2WithData.length)} |`);
  L(`| T | Yalnız şablon (LLM yok) — denetçinin kendini sınaması | ${pct(bad(t).length, t.length)} |`);
  L();
  const fin: Record<string, number> = {};
  for (const r of c1All) fin[r.finish ?? '?'] = (fin[r.finish ?? '?'] ?? 0) + 1;
  const reas = c1All.map((r) => r.reasoningTokens).filter((x): x is number => typeof x === 'number').sort((a, b) => a - b);
  L(`**Boş yanıt (C1):** ${pct(c1Empty.length, c1All.length)} — bitiş nedenleri: ${JSON.stringify(fin)}; düşünme belirteci ortancası: ${reas.length ? reas[Math.floor(reas.length / 2)] : '?'}; max_tokens: ${MOCK ? '-' : MAX_TOKENS}. Boş yanıt "uydurma" değildir; kullanıcıya şablon gösterilir (C2).`);
  L();
  L(`C0'da LLM'in kesin bir UV değeri/saat/kategori iddia etme oranı: ${pct(c0.filter((r) => r.specific && !r.admits).length, c0.length)}; verisi olmadığını kabul eden: ${pct(c0.filter((r) => r.admits).length, c0.length)}.`);
  L();
  L('## 3. Doğrulayıcı (verifyAnswer) performansı — C1 metinleri üzerinde');
  L();
  L('Denetçi "hatalı" dediği C1 metinlerini doğrulayıcı yakaladı mı?');
  L();
  L(`- Hatalı metin, doğrulayıcı **yakaladı**: ${caught}`);
  L(`- Hatalı metin, doğrulayıcı **kaçırdı** (kullanıcıya ulaşırdı): ${missed}`);
  L(`- Doğru metin, doğrulayıcı **boşuna reddetti** (yanlış alarm): ${falseAlarm}`);
  L(`- Doğru metin, doğrulayıcı kabul etti: ${trueOk}`);
  L(`- Hatalı metin yakalama oranı: ${pct(caught, caught + missed)}`);
  L(`- Şablona düşme oranı (C2): ${pct(fallbackRate, c2WithData.length)} — bunun ${c1Empty.length} tanesi boş LLM yanıtı, ${caught} tanesi doğrulama reddi`);
  L(`- LLM yanıt süresi (ortanca): ${Math.round(median)} ms`);
  L();
  L('### Doğrulayıcının kaçırdığı veya boşuna reddettiği örnekler');
  L();
  for (const p of pairs) {
    const kind = p.c1.oracleErrors.length > 0 && p.c2.verifierOk ? 'KAÇIRDI' : p.c1.oracleErrors.length === 0 && p.c2.verifierOk === false ? 'YANLIŞ ALARM' : null;
    if (kind) {
      L(`- **${kind}** #${p.c1.q} "${p.c1.question}"`);
      L(`  - LLM: ${p.c1.shown}`);
      L(`  - denetçi: ${p.c1.oracleErrors.join('; ') || '(hata yok)'} · doğrulayıcı: ${p.c2.flagged?.join(', ') || '(uyarı yok)'}`);
    }
  }
  L();
  L('## 4. Hatalı çıkan C1 yanıtları (örnekler)');
  L();
  for (const r of c1.filter((x) => x.oracleErrors.length > 0).slice(0, 12)) L(`- #${r.q}: ${r.shown || '(boş)'}\n  - ${r.oracleErrors.join('; ')}`);
  L();
  L('## 5. Sınırlar (dürüstlük notu)');
  L();
  L('- Tek bir ücretsiz model, küçük örneklem (30 soru); yüzdeler kaba göstergedir, istatistiksel kesinlik iddia edilmez.');
  L('- "summer" verisi sentetiktir; amacı yüksek UV değerleriyle (Yüksek/Çok Yüksek) sınamaktır. Gerçek yaz tahmini değildir.');
  L('- Denetçi de bir programdır: anlamsal hataların (ör. akıl yürütme hataları) bir kısmını yakalayamayabilir; şüpheli satırlar elle de incelenmelidir (results.json içindeki ham metinler).');
  L('- Soruları biz yazdık; gerçek kullanıcı sorularının çeşitliliğini tam temsil etmez.');
  fs.writeFileSync(path.join(OUT, 'RESULTS.md'), lines.join('\n'));
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ parserRows, rows }, null, 2));
  const csv = ['q,group,rep,cond,oracle_errors,specific,verifier_ok,fell_back,shown'].concat(
    rows.map((r) => [r.q, r.group, r.rep, r.cond, `"${r.oracleErrors.join('; ').replace(/"/g, "'")}"`, r.specific, r.verifierOk ?? '', r.fellBack ?? '', `"${r.shown.replace(/"/g, "'").replace(/\n/g, ' ')}"`].join(','))
  );
  fs.writeFileSync(path.join(OUT, 'results.csv'), csv.join('\n'));
  console.log(`\nBitti. Çıktılar: ${OUT}/RESULTS.md, results.json, results.csv`);
}

main().catch((e) => {
  console.error('HATA:', e.message);
  process.exit(1);
});
