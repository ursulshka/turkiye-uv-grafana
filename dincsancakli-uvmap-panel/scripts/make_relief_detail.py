"""Yakınlaşınca kullanılan ayrıntılı kabartma karolarını üretir (4 kat çözünürlük).

Girdi: terrain_dem_detail.png (7020x3015, rakım = R*256 + G - 1000 metre, panelin harita izdüşümünde; ~240 m/piksel).
       scripts/fetch_terrain_tiles.js ile şu ayarlarla indirilir: Z=9, X0=292, X1=319, Y0=189, Y1=201, S=9
       (ve indirilen dosya adı terrain_dem_detail.png).
Çalıştırma: pip install numpy pillow && python3 scripts/make_relief_detail.py terrain_dem_detail.png

Çıktılar:
  src/img/relief/detail/s_<sütun>_<satır>.jpg  512x512 gri kabartma gölgesi (yalnızca Türkiye'ye değen karolar)
  src/img/relief/detail/w_<sütun>_<satır>.png  512x512 göl ve nehir katmanı (yalnızca suyu olan karolar)
  src/data/reliefDetail.ts                     karoların listesi (webpack bunları dist'e kopyalar)
Ayrıca src/img/relief/shade.png'nin kara maskesi il sınırlarından yeniden çizilir; böylece genel görünüm,
ayrıntılı görünüm ve SVG il sınırları birebir aynı kıyı çizgisini kullanır.
"""
import json, math, os, re, sys
import numpy as np
from PIL import Image, ImageDraw

PANEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(PANEL, 'src', 'img', 'relief', 'detail')
S = 9  # piksel / harita birimi (genel görünümde 2.25)
TILE = 512
COS = math.cos(math.radians(39)); K = 52

_a = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(np.int32)
elev = (_a[..., 0] * 256 + _a[..., 1] - 1000).astype(np.float32)
H, W = elev.shape
assert (W, H) == (780 * S, 335 * S), (W, H)

# İl sınırları (provinces.ts'teki SVG yolları, harita birimi)
src = open(os.path.join(PANEL, 'src', 'data', 'provinces.ts'), encoding='utf-8').read()
provinces = json.loads(src[src.index('= [') + 2: src.rindex(']') + 1])
def polys(d):
    for part in re.findall(r'M[^M]+', d):
        nums = [float(n) for n in re.findall(r'-?\d+(?:\.\d+)?', part)]
        yield list(zip(nums[0::2], nums[1::2]))

def land_mask(scale, w, h, ss=3):
    big = Image.new('L', (w * ss, h * ss), 0); dr = ImageDraw.Draw(big)
    for p in provinces:
        for poly in polys(p['d']):
            if len(poly) >= 3:
                dr.polygon([(x * scale * ss, y * scale * ss) for x, y in poly], fill=255)
    return np.asarray(big.resize((w, h), Image.LANCZOS)).astype(np.float32) / 255.0

mask = land_mask(S, W, H, ss=2)
land = mask > 0.5

# Kabartma gölgesi: genel görünümle aynı ışıklar; yükseklik abartısı piksel küçüldüğü için biraz azaltıldı
mpp = 1000 * 111.0 / (K * S)
z = 3.0
gy, gx = np.gradient(elev * z, mpp)
slope = np.arctan(np.hypot(gx, gy)); aspect = np.arctan2(-gx, gy)
def shade(az, alt):
    az, alt = math.radians(az), math.radians(alt)
    return np.clip(np.sin(alt) * np.cos(slope) + np.cos(alt) * np.sin(slope) * np.cos(az - aspect), 0, 1)
hs = 0.55 * shade(315, 40) + 0.25 * shade(270, 50) + 0.20 * shade(0, 55)
hs = (hs - hs[land].min()) / (np.percentile(hs[land], 99.5) - hs[land].min())
lit = np.clip(0.10 + 1.05 * np.power(np.clip(hs, 0, 1), 1.25), 0, 1)
lit8 = (lit * 255).astype(np.uint8)

# Su: göller ve ana nehirler (Natural Earth), yalnızca kara içinde
SS = 2
wbig = Image.new('L', (W * SS, H * SS), 0); dw = ImageDraw.Draw(wbig)
def proj(lon, lat):
    return ((lon - 25.55) * COS * K * S * SS, (42.2 - lat) * K * S * SS)
def rings(geom):
    ps = geom['coordinates'] if geom['type'] == 'MultiPolygon' else [geom['coordinates']]
    return [p[0] for p in ps]
for f in json.load(open(f'{PANEL}/scripts/ne_10m_lakes_turkey.geojson', encoding='utf-8'))['features']:
    for r in rings(f['geometry']):
        dw.polygon([proj(x, y) for x, y in r], fill=255)
for f in json.load(open(f'{PANEL}/scripts/ne_10m_rivers_turkey.geojson', encoding='utf-8'))['features']:
    g = f['geometry']
    for line in (g['coordinates'] if g['type'] == 'MultiLineString' else [g['coordinates']]):
        dw.line([proj(x, y) for x, y in line], fill=200, width=round(0.45 * S * SS), joint='curve')
wa = np.asarray(wbig.resize((W, H), Image.LANCZOS)).astype(np.float32) / 255.0 * mask
walpha = (np.clip(wa, 0, 1) * 235).astype(np.uint8)

os.makedirs(OUT, exist_ok=True)
for fn in os.listdir(OUT):
    os.remove(os.path.join(OUT, fn))
shades, waters, total = [], [], 0
for r in range(math.ceil(H / TILE)):
    for c in range(math.ceil(W / TILE)):
        ys, xs = slice(r * TILE, min(H, (r + 1) * TILE)), slice(c * TILE, min(W, (c + 1) * TILE))
        if mask[ys, xs].max() < 0.02:
            continue
        tile = np.zeros((TILE, TILE), np.uint8)
        t = lit8[ys, xs]; tile[: t.shape[0], : t.shape[1]] = t
        name = f's_{c}_{r}.jpg'
        Image.fromarray(tile, 'L').save(os.path.join(OUT, name), quality=80, optimize=True, progressive=True)
        shades.append((c, r, name)); total += os.path.getsize(os.path.join(OUT, name))
        a = walpha[ys, xs]
        if a.max() > 8:
            rgba = np.zeros((TILE, TILE, 4), np.uint8)
            rgba[..., 0], rgba[..., 1], rgba[..., 2] = 158, 184, 204
            rgba[: a.shape[0], : a.shape[1], 3] = a
            wn = f'w_{c}_{r}.png'
            Image.fromarray(rgba, 'RGBA').save(os.path.join(OUT, wn), optimize=True)
            waters.append((c, r, wn)); total += os.path.getsize(os.path.join(OUT, wn))

with open(os.path.join(PANEL, 'src', 'data', 'reliefDetail.ts'), 'w', encoding='utf-8') as fh:
    fh.write('// BU DOSYA OTOMATİK ÜRETİLDİ: scripts/make_relief_detail.py\n')
    fh.write('// Arazi: AWS Terrain Tiles (SRTM, EU-DEM vb.), göl ve nehir: Natural Earth\n\n')
    for c, r, n in shades + waters:
        fh.write(f"import {n[0]}{c}_{r} from '../img/relief/detail/{n}';\n")
    fh.write(f'\n/** Ayrıntılı karoların çözünürlüğü: piksel / harita birimi */\nexport const DETAIL_SCALE = {S};\n')
    fh.write(f'/** Karo kenarı, piksel */\nexport const DETAIL_TILE = {TILE};\n\n')
    fh.write('/** Kabartma gölgesi karoları, "sütun_satır" -> adres */\nexport const DETAIL_SHADE: Record<string, string> = {\n')
    for c, r, n in shades:
        fh.write(f"  '{c}_{r}': s{c}_{r},\n")
    fh.write('};\n\n/** Göl ve nehir karoları (yalnızca suyu olanlar) */\nexport const DETAIL_WATER: Record<string, string> = {\n')
    for c, r, n in waters:
        fh.write(f"  '{c}_{r}': w{c}_{r},\n")
    fh.write('};\n')

# Genel görünümün kara maskesini de il sınırlarından çiz (kıyılar her yerde aynı olsun)
base_path = os.path.join(PANEL, 'src', 'img', 'relief', 'shade.png')
base = np.asarray(Image.open(base_path).convert('LA')).copy()
bm = land_mask(2.25, base.shape[1], base.shape[0], ss=3)
base[..., 1] = (bm * 255).astype(np.uint8)
Image.fromarray(base, 'LA').save(base_path)

print(f'gölge karosu: {len(shades)}, su karosu: {len(waters)}, toplam {total // 1024} KB')
