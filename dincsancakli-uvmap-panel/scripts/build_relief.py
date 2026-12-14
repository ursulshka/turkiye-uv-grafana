"""
Kabartma (3D) görünüm için il merkezlerinin rakımını panelin kullanacağı TypeScript dosyasına çevirir.

Girdi:  scripts/elevations_open_meteo.json -> 81 il merkezinin rakımı (metre).
        Open-Meteo Elevation API'den (Copernicus DEM GLO-90, 90 m çözünürlük) tek istekle alındı.
Çalıştırma:  python3 scripts/build_relief.py
Çıktı:       src/data/relief.ts
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)


def main():
    elev = json.load(open(os.path.join(HERE, 'elevations_open_meteo.json'), encoding='utf-8'))
    cities = {int(k): v for k, v in elev['cities'].items()}
    assert len(cities) == 81
    with open(os.path.join(ROOT, 'src', 'data', 'relief.ts'), 'w', encoding='utf-8') as fh:
        fh.write('// BU DOSYA OTOMATİK ÜRETİLDİ: scripts/build_relief.py\n')
        fh.write(f"// Rakım kaynağı: {elev['source']}\n\n")
        fh.write('/** İl merkezlerinin rakımı (metre), plaka -> rakım */\n')
        fh.write('export const CITY_ELEVATION: Record<number, number> = ')
        json.dump(cities, fh)
        fh.write(';\n')
    print('iller:', len(cities))


if __name__ == '__main__':
    main()
