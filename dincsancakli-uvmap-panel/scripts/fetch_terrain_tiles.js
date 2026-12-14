/**
 * Kabartma görünümünün yükseklik verisini indirir (TARAYICIDA çalıştırılır).
 *
 * Kaynak: AWS Open Data "Terrain Tiles" (Terrarium biçimi, zoom 8). Türkiye için veriler
 * ağırlıklı olarak NASA SRTM ve EU-DEM'den gelir. Ayrıntı: https://registry.opendata.aws/terrain-tiles/
 *
 * Kullanım: Herhangi bir sayfada geliştirici konsolunu açın, bu dosyanın içeriğini yapıştırın.
 * Sonunda "terrain_dem.png" indirilir (1755x754, rakım = R*256 + G - 1000 metre, panelin harita izdüşümünde).
 * Ardından: python3 scripts/make_relief_assets.py terrain_dem.png
 */
(async () => {
  const Z = 8,
    X0 = 146,
    X1 = 159,
    Y0 = 94,
    Y1 = 100,
    T = 256;
  const MW = (X1 - X0 + 1) * T,
    MH = (Y1 - Y0 + 1) * T;
  const mosaic = new Float32Array(MW * MH);
  for (let x = X0; x <= X1; x++) {
    await Promise.all(
      Array.from({ length: Y1 - Y0 + 1 }, (_, i) => Y0 + i).map(async (y) => {
        const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${x}/${y}.png`);
        const bmp = await createImageBitmap(await r.blob());
        const c = new OffscreenCanvas(T, T);
        const g = c.getContext('2d');
        g.drawImage(bmp, 0, 0);
        const d = g.getImageData(0, 0, T, T).data;
        for (let j = 0; j < T; j++) {
          for (let i = 0; i < T; i++) {
            const k = (j * T + i) * 4;
            mosaic[((y - Y0) * T + j) * MW + (x - X0) * T + i] = d[k] * 256 + d[k + 1] + d[k + 2] / 256 - 32768;
          }
        }
      })
    );
  }
  // Panelin izdüşümü (scripts/build_geo.py ile aynı): x = (boylam-25.55)·cos(39°)·52, y = (42.2-enlem)·52, ölçek 2.25
  const S = 2.25,
    COS = Math.cos((39 * Math.PI) / 180),
    K = 52,
    W = Math.round(780 * S),
    H = Math.round(335 * S);
  const out = new OffscreenCanvas(W, H);
  const og = out.getContext('2d');
  const img = og.createImageData(W, H);
  const world = T * 2 ** Z;
  const at = (a, b) => mosaic[Math.min(MH - 1, Math.max(0, b)) * MW + Math.min(MW - 1, Math.max(0, a))];
  for (let py = 0; py < H; py++) {
    const lr = ((42.2 - py / S / K) * Math.PI) / 180;
    const Ym = ((1 - Math.log(Math.tan(lr) + 1 / Math.cos(lr)) / Math.PI) / 2) * world - Y0 * T;
    for (let px = 0; px < W; px++) {
      const Xm = ((25.55 + px / S / (COS * K) + 180) / 360) * world - X0 * T;
      const x0 = Math.floor(Xm),
        y0 = Math.floor(Ym),
        fx = Xm - x0,
        fy = Ym - y0;
      const e =
        at(x0, y0) * (1 - fx) * (1 - fy) +
        at(x0 + 1, y0) * fx * (1 - fy) +
        at(x0, y0 + 1) * (1 - fx) * fy +
        at(x0 + 1, y0 + 1) * fx * fy;
      const v = Math.max(0, Math.min(65535, Math.round(e) + 1000));
      const k = (py * W + px) * 4;
      img.data[k] = v >> 8;
      img.data[k + 1] = v & 255;
      img.data[k + 3] = 255;
    }
  }
  og.putImageData(img, 0, 0);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(await out.convertToBlob({ type: 'image/png' }));
  a.download = 'terrain_dem.png';
  a.click();
})();
