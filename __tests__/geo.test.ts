import { distanceMetres } from '../src/utils/geo';

describe('distanceMetres', () => {
  const origin = { latitude: 22.7196, longitude: 75.8577 };

  it('returns zero for the same point', () => {
    expect(distanceMetres(origin, origin)).toBe(0);
  });

  it('measures about 100 metres for a 0.0009 degree shift north', () => {
    const d = distanceMetres(origin, { latitude: origin.latitude + 0.0009, longitude: origin.longitude });
    expect(d).toBeGreaterThan(99);
    expect(d).toBeLessThan(101);
  });
});