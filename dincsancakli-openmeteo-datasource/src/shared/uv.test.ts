import { NO_DATA_COLOR, uvCategory, uvColor } from './uv';

describe('uvCategory (WHO scale)', () => {
  it.each([
    [0, 'low'], [2.4, 'low'], [2.5, 'moderate'], [5.4, 'moderate'], [5.5, 'high'], [7.4, 'high'],
    [7.5, 'very_high'], [10.4, 'very_high'], [10.5, 'extreme'], [15, 'extreme'],
  ])('%p -> %s', (uv, id) => {
    expect(uvCategory(uv)?.id).toBe(id);
  });
  it('returns null / grey for missing data', () => {
    expect(uvCategory(null)).toBeNull();
    expect(uvCategory(NaN)).toBeNull();
    expect(uvColor(undefined)).toBe(NO_DATA_COLOR);
  });
});
