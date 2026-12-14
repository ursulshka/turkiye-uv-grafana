"""Kabartma görünümünün görüntü dosyalarını üretir.

Girdi: scripts/fetch_terrain_tiles.js ile indirilen terrain_dem.png (1755x754, rakım = R*256 + G - 1000).
Çalıştırma: pip install numpy pillow && python3 scripts/make_relief_assets.py terrain_dem.png

Outputs (into the panel's src/img/relief/):
  shade.png  1755x754 L+A: brightness factor for the relief (multiplied with UV colours), alpha = Turkey land mask
  water.png  1755x754 RGBA: lakes and main rivers (Natural Earth)
  elev.png   878x377 RGB: elevation in metres, R*256+G-1000 (used for the altitude correction of UV)
"""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

PANEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEM_PNG = sys.argv[1]
OUT = os.path.join(PANEL, 'src', 'img', 'relief')
os.makedirs(OUT, exist_ok=True)
S = 2.25
COS = math.cos(math.radians(39)); K = 52
_a = np.asarray(Image.open(DEM_PNG).convert('RGB')).astype(np.int32)
elev = (_a[..., 0] * 256 + _a[..., 1] - 1000).astype(np.float32)
H, W = elev.shape

def proj(lon, lat, ss=S):
    return ((lon - 25.55) * COS * K * ss, (42.2 - lat) * K * ss)

def rings(geom):
    polys = geom['coordinates'] if geom['type'] == 'MultiPolygon' else [geom['coordinates']]
    return [p[0] for p in polys]

# anti-aliased land mask: draw at 3x, downsample
SS = 3
big = Image.new('L', (W * SS, H * SS), 0); d = ImageDraw.Draw(big)
for f in json.load(open(f'{PANEL}/scripts/ne_10m_admin1_turkey.geojson', encoding='utf-8'))['features']:
    for r in rings(f['geometry']):
        d.polygon([proj(x, y, S * SS) for x, y in r], fill=255)
mask = np.asarray(big.resize((W, H), Image.LANCZOS)).astype(np.float32) / 255.0

# hillshade
mpp = 1000 * 111.0 / (K * S)  # metres per pixel (north-south)
z = 4.0
gy, gx = np.gradient(elev * z, mpp)
slope = np.arctan(np.hypot(gx, gy)); aspect = np.arctan2(-gx, gy)
def shade(az, alt):
    az, alt = math.radians(az), math.radians(alt)
    return np.clip(np.sin(alt) * np.cos(slope) + np.cos(alt) * np.sin(slope) * np.cos(az - aspect), 0, 1)
hs = 0.55 * shade(315, 40) + 0.25 * shade(270, 50) + 0.20 * shade(0, 55)
land = mask > 0.5
hs = (hs - hs[land].min()) / (np.percentile(hs[land], 99.5) - hs[land].min())
lit = np.clip(0.10 + 1.05 * np.power(np.clip(hs, 0, 1), 1.25), 0, 1)
la = np.dstack([(lit * 255).astype(np.uint8), (mask * 255).astype(np.uint8)])
Image.fromarray(la, 'LA').save(f'{OUT}/shade.png')

# water: lakes + rivers, only inside Turkey
wbig = Image.new('L', (W * SS, H * SS), 0); dw = ImageDraw.Draw(wbig)
for f in json.load(open(f'{PANEL}/scripts/ne_10m_lakes_turkey.geojson', encoding='utf-8'))['features']:
    for r in rings(f['geometry']):
        dw.polygon([proj(x, y, S * SS) for x, y in r], fill=255)
for f in json.load(open(f'{PANEL}/scripts/ne_10m_rivers_turkey.geojson', encoding='utf-8'))['features']:
    g = f['geometry']
    for line in (g['coordinates'] if g['type'] == 'MultiLineString' else [g['coordinates']]):
        dw.line([proj(x, y, S * SS) for x, y in line], fill=200, width=4)
wa = np.asarray(wbig.resize((W, H), Image.LANCZOS)).astype(np.float32) / 255.0 * mask
rgba = np.zeros((H, W, 4), np.uint8)
rgba[..., 0], rgba[..., 1], rgba[..., 2] = 158, 184, 204
rgba[..., 3] = (np.clip(wa, 0, 1) * 235).astype(np.uint8)
Image.fromarray(rgba, 'RGBA').save(f'{OUT}/water.png')

# half-resolution elevation for the UV altitude correction
eh = np.asarray(Image.fromarray(elev, 'F').resize(((W + 1) // 2, (H + 1) // 2), Image.BILINEAR))
v = np.clip(np.round(eh) + 1000, 0, 65535).astype(np.uint32)
rgb = np.dstack([(v >> 8).astype(np.uint8), (v & 255).astype(np.uint8), np.zeros_like(v, np.uint8)])
Image.fromarray(rgb, 'RGB').save(f'{OUT}/elev.png')

for n in ('shade.png', 'water.png', 'elev.png'):
    print(n, Image.open(f'{OUT}/{n}').size, os.path.getsize(f'{OUT}/{n}') // 1024, 'KB')
