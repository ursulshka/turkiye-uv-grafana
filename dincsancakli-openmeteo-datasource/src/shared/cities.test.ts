import { CITIES, resolveCities } from './cities';

describe('CITIES', () => {
  it('has 81 provinces with unique plate codes 1..81', () => {
    expect(CITIES).toHaveLength(81);
    expect(CITIES.map((c) => c.plate).sort((a, b) => a - b)).toEqual(Array.from({ length: 81 }, (_, i) => i + 1));
    expect(new Set(CITIES.map((c) => c.name)).size).toBe(81);
  });
  it('keeps all coordinates inside Turkey\'s bounding box', () => {
    for (const c of CITIES) {
      expect(c.lat).toBeGreaterThan(35.8);
      expect(c.lat).toBeLessThan(42.2);
      expect(c.lon).toBeGreaterThan(25.6);
      expect(c.lon).toBeLessThan(44.9);
    }
  });
});

describe('resolveCities', () => {
  it('returns all provinces for empty input', () => {
    expect(resolveCities('').cities).toHaveLength(81);
    expect(resolveCities(undefined).cities).toHaveLength(81);
  });
  it('resolves plates and names, ignoring case, Turkish letters and duplicates', () => {
    const { cities, unknown } = resolveCities('34, ankara, 07, IĞDIR, izmir, 34');
    expect(cities.map((c) => c.plate)).toEqual([34, 6, 7, 76, 35]);
    expect(unknown).toEqual([]);
  });
  it('reports unknown tokens', () => {
    expect(resolveCities('34, Atlantis, 99').unknown).toEqual(['Atlantis', '99']);
  });
});
