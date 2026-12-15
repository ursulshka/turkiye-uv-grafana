import { parsePlan } from '../parsePlan';

const ok = (q: string) => {
  const r = parsePlan(q);
  if (!r.ok) {
    throw new Error(`not parsed: ${q} (${r.reason})`);
  }
  return r.plan;
};

describe('parsePlan', () => {
  it('understands "Yarın 12-15 arası Antalya\'da olacağım"', () => {
    expect(ok("Yarın 12-15 arası Antalya'da olacağım")).toMatchObject({ plate: 7, dayOffset: 1, startHour: 12, endHour: 15 });
  });
  it('understands clock formats and "ile"', () => {
    expect(ok("bugün 12:00–15:00 İzmir'deyim")).toMatchObject({ plate: 35, dayOffset: 0, startHour: 12, endHour: 15 });
    expect(ok('Ankara yarın 9 ile 11 arası')).toMatchObject({ plate: 6, dayOffset: 1, startHour: 9, endHour: 11 });
  });
  it('maps parts of the day', () => {
    expect(ok("Bugün İstanbul'da öğleden sonra dışarıdayım")).toMatchObject({ plate: 34, startHour: 13, endHour: 17 });
    expect(ok("Yarın sabah Ankara'ya gideceğim")).toMatchObject({ plate: 6, dayOffset: 1, startHour: 6, endHour: 11 });
    expect(ok("Rize'de akşam yürüyüş")).toMatchObject({ plate: 53, startHour: 17, endHour: 20 });
  });
  it('understands day after tomorrow and single hours', () => {
    expect(ok("Yarından sonra Rize'de 10:00-13:00")).toMatchObject({ plate: 53, dayOffset: 2, startHour: 10, endHour: 13 });
    expect(ok("İzmir'de saat 14'te")).toMatchObject({ plate: 35, startHour: 14, endHour: 14 });
  });
  it('handles dotless/dotted İ and Iğdır correctly', () => {
    expect(ok("IĞDIR'DA yarın öğlen")).toMatchObject({ plate: 76, dayOffset: 1 });
    expect(ok("izmir'e gidiyorum")).toMatchObject({ plate: 35 });
  });
  it('records assumptions when day / hours are missing', () => {
    const p = ok("Antalya'dayım");
    expect(p).toMatchObject({ dayOffset: 0, startHour: 0, endHour: 23 });
    expect(p.assumptions).toHaveLength(2);
  });
  it('uses the first city when several are mentioned', () => {
    const p = ok("Önce Ankara sonra İzmir'e gideceğim");
    expect(p.plate).toBe(6);
    expect(p.assumptions[0]).toMatch(/ilk/);
  });
  it('does not mistake ordinary words for provinces', () => {
    expect(parsePlan('karşı tarafa geçeceğim yarın')).toEqual({ ok: false, reason: 'no_city' });
    expect(parsePlan('Hava nasıl olacak?')).toEqual({ ok: false, reason: 'no_city' });
  });
  it('rejects impossible hours', () => {
    expect(parsePlan('Antalya 25-30 arası')).toEqual({ ok: false, reason: 'bad_hours' });
  });

  it("understands 'Kars'tayım' (suffix after a voiceless consonant)", () => {
    const r = parsePlan("Bugün gece 21-23 arası Kars'tayım");
    expect(r.ok && r.plan.city).toBe('Kars');
  });

  it.each([
    "Haftaya Çarşamba İzmir'de UV ne olur?",
    "Önümüzdeki hafta Antalya'ya gideceğim",
    "Cuma günü Ankara'dayım",
    "3 gün sonra Bursa'da olacağım",
  ])('refuses unsupported day references instead of answering for today: %s', (q) => {
    expect(parsePlan(q)).toEqual({ ok: false, reason: 'bad_day' });
  });

  it('a supported day word wins over a weekday mention', () => {
    const r = parsePlan("Yarın Antalya'dayım, cuma değil");
    expect(r.ok && r.plan.dayOffset).toBe(1);
  });
});
