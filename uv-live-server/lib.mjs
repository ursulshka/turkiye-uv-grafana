// Saf fonksiyonlar (ağ yok): Open-Meteo adresini kurma, cevabı okuma, mesajı biçimlendirme.
// server.mjs bunları kullanır; test.mjs bunları test eder.

/** Open-Meteo'nun anlık (15 dakikalık) UV değeri için tek istek: 81 il merkezi birlikte sorulur. */
export function buildUrl(cities, base = 'https://api.open-meteo.com/v1/forecast') {
  const lat = cities.map((c) => c.lat).join(',');
  const lon = cities.map((c) => c.lon).join(',');
  return `${base}?latitude=${lat}&longitude=${lon}&current=uv_index,is_day&timezone=Europe%2FIstanbul`;
}

/**
 * Open-Meteo cevabını il başına değerlere çevirir. Cevap, sorudaki sırayla konum başına bir eleman içeren dizidir.
 * Değeri olmayan ya da sayı olmayan il atlanır (değer uydurulmaz).
 * @returns {{ time: string, values: Array<{plate:number,name:string,uv:number,isDay:boolean}> }}
 */
export function parseOpenMeteo(json, cities) {
  const list = Array.isArray(json) ? json : [json];
  if (list.length !== cities.length) {
    throw new Error(`Open-Meteo ${cities.length} konum yerine ${list.length} konum döndürdü`);
  }
  const values = [];
  let time = '';
  list.forEach((loc, i) => {
    const cur = loc && loc.current;
    const uv = cur ? cur.uv_index : undefined;
    if (typeof uv !== 'number' || !Number.isFinite(uv) || uv < 0) {
      return;
    }
    time = time || cur.time;
    values.push({ plate: cities[i].plate, name: cities[i].name, uv: Math.round(uv * 100) / 100, isDay: cur.is_day === 1 });
  });
  if (values.length === 0) {
    throw new Error('Open-Meteo cevabında hiç UV değeri yok');
  }
  return { time, values };
}

/** Panele giden UV mesajı */
export function uvMessage(seq, parsed, fetchedAt) {
  return {
    type: 'uv',
    source: 'open-meteo',
    seq,
    time: parsed.time, // Open-Meteo'nun ölçüm/tahmin anı (Türkiye saati, 15 dakikalık adım)
    fetchedAt: fetchedAt.toISOString(), // sunucunun veriyi çektiği an
    values: parsed.values,
  };
}
