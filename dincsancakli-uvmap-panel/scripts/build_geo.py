"""
Türkiye il sınırlarını ve il merkezlerini panelin kullanacağı TypeScript dosyasına çevirir.

Kaynak: Natural Earth (kamu malı / public domain)
  - ne_10m_admin_1_states_provinces  -> il sınırları (81 il)
  - ne_10m_populated_places          -> il merkezlerinin koordinatları

Çalıştırma (yalnızca harita verisini yeniden üretmek gerekirse):
  pip install shapely
  python3 scripts/build_geo.py

Çıktılar:
  src/data/provinces.ts  -> panelde çizilen SVG yolları (path) ve il noktaları
  src/data/cities.json   -> 81 ilin plaka, ad, enlem, boylam listesi
                            (Kişi 1'in veri kaynağı da bu listeyi kullanır)
"""
import json
import math
import os

from shapely.geometry import MultiPolygon, Point, Polygon, shape

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

# Haritanın "dikdörtgen" görünüm alanı (SVG viewBox) ve basit eşdikdörtgen izdüşüm
LON0, LAT0 = 35.2, 39.0
K = 52.0  # 1 derece = 52 birim
COS = math.cos(math.radians(LAT0))
MIN_LON, MAX_LAT = 25.55, 42.2


def project(lon, lat):
    x = (lon - MIN_LON) * COS * K
    y = (MAX_LAT - lat) * K
    return round(x, 1), round(y, 1)


def ring_to_path(coords):
    pts = [project(x, y) for x, y in coords]
    out = []
    last = None
    for p in pts:
        if p != last:
            out.append(p)
            last = p
    return 'M' + 'L'.join(f'{x:g},{y:g}' for x, y in out) + 'Z'


def geom_to_path(geom):
    polys = list(geom.geoms) if isinstance(geom, MultiPolygon) else [geom]
    parts = []
    for p in polys:
        if p.area < 0.004:  # çok küçük adacıkları atla
            continue
        parts.append(ring_to_path(p.exterior.coords))
    return ''.join(parts)


# Natural Earth'te bazı il merkezleri "populated places" katmanında yok;
# bunlar için ilin etiket noktası (latitude/longitude alanı) kullanılır.
NAME_FIX = {'Elâzığ': 'Elazığ', 'Hakkâri': 'Hakkari'}


def main():
    prov = json.load(open(os.path.join(HERE, 'ne_10m_admin1_turkey.geojson'), encoding='utf-8'))['features']
    places_path = os.path.join(HERE, 'ne_10m_populated_places_turkey.json')
    places = json.load(open(places_path, encoding='utf-8'))

    cities = []
    shapes = []
    for f in prov:
        p = f['properties']
        g = shape(f['geometry'])
        name = NAME_FIX.get(p['name_tr'], p['name_tr'])
        plate = int(p['iso_3166_2'].split('-')[1])
        caps = [
            t
            for t in places
            if t['FEATURECLA'] in ('Admin-1 capital', 'Admin-0 capital')
            and g.buffer(0.02).contains(Point(t['LONGITUDE'], t['LATITUDE']))
        ]
        if caps:
            c = max(caps, key=lambda t: t['POP_MAX'])
            lat, lon, src = c['LATITUDE'], c['LONGITUDE'], 'populated_places'
        else:
            lat, lon, src = p['latitude'], p['longitude'], 'label_point'
        lat, lon = round(lat, 4), round(lon, 4)
        cities.append({'plate': plate, 'name': name, 'lat': lat, 'lon': lon, 'coordSource': src})
        simple = g.simplify(0.015, preserve_topology=True)
        x, y = project(lon, lat)
        shapes.append({'plate': plate, 'name': name, 'lat': lat, 'lon': lon, 'x': x, 'y': y, 'd': geom_to_path(simple)})

    cities.sort(key=lambda c: c['plate'])
    shapes.sort(key=lambda c: c['plate'])

    width = round((44.85 - MIN_LON) * COS * K)
    height = round((MAX_LAT - 35.75) * K)

    with open(os.path.join(ROOT, 'src', 'data', 'cities.json'), 'w', encoding='utf-8') as fh:
        json.dump(cities, fh, ensure_ascii=False, indent=2)

    with open(os.path.join(ROOT, 'src', 'data', 'provinces.ts'), 'w', encoding='utf-8') as fh:
        fh.write('// BU DOSYA OTOMATİK ÜRETİLDİ: scripts/build_geo.py\n')
        fh.write('// Harita verisi: Natural Earth (kamu malı / public domain), naturalearthdata.com\n\n')
        fh.write('export interface Province {\n  plate: number;\n  name: string;\n  lat: number;\n  lon: number;\n')
        fh.write('  /** il merkezinin harita üzerindeki x,y konumu */\n  x: number;\n  y: number;\n')
        fh.write('  /** il sınırının SVG yolu */\n  d: string;\n}\n\n')
        fh.write(f'export const MAP_WIDTH = {width};\nexport const MAP_HEIGHT = {height};\n\n')
        fh.write('export const PROVINCES: Province[] = ')
        json.dump(shapes, fh, ensure_ascii=False)
        fh.write(';\n')
    print('iller:', len(shapes), 'viewBox:', width, height)


if __name__ == '__main__':
    main()
