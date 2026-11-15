import { describe, it, expect } from 'vitest';
import { mulberry32, simulate } from '../../src/lib/forecastSim';

const drivers = [1, 2, 3, 4].map((d) => ({ driverId: d, constructorId: d <= 2 ? 10 : 20 }));

describe('forecast simulation', () => {
  it('mulberry32 is deterministic and in [0, 1)', () => {
    const a = mulberry32(7);
    const b = mulberry32(7);
    const xs = Array.from({ length: 100 }, () => a());
    expect(xs).toEqual(Array.from({ length: 100 }, () => b()));
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
  });
  it('is deterministic for a seed', () => {
    const a = simulate(drivers, new Map([[10, -300], [20, 300]]), [-200, 0, 200], 0.07, 42, 2000);
    expect(simulate(drivers, new Map([[10, -300], [20, 300]]), [-200, 0, 200], 0.07, 42, 2000)).toEqual(a);
  });
  it('the much faster team almost always wins, and win chances sum to 1', () => {
    const c = simulate(drivers, new Map([[10, -2000], [20, 2000]]), [0], 0, 1, 2000);
    expect(c.get(1)!.win + c.get(2)!.win).toBeGreaterThan(0.99);
    expect([...c.values()].reduce((s, x) => s + x.win, 0)).toBeCloseTo(1, 9);
    expect(c.get(3)!.points).toBe(1);
  });
  it('a certain retirement means no win', () => {
    expect(simulate(drivers, new Map([[10, 0], [20, 0]]), [0], 1, 1, 500).get(1)).toEqual({ win: 0, podium: 0, points: 0 });
  });
  it('leaves out drivers of teams without a forecast', () => {
    expect(simulate(drivers, new Map([[10, 0]]), [0], 0, 1, 100).has(3)).toBe(false);
  });
});
