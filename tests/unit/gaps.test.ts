import { describe, it, expect } from 'vitest';
import { cumulativeGaps } from '../../src/lib/gaps';
import { gapTime } from '../../src/lib/format';
import { lapsByDriver, raceId, synthetic } from '../helpers';

const gaps = (laps: ReturnType<typeof synthetic>, ref: number, d: number) => cumulativeGaps(laps, ref)[d].map((p) => p.gapMs);

describe('cumulativeGaps', () => {
  it('reference is all zeros', () => {
    expect(gaps(synthetic(2, 3, 90000), 1, 1)).toEqual([0, 0, 0]);
  });
  it('accumulates per lap', () => {
    expect(gaps(synthetic(2, 3, 90000, (d) => (d === 2 ? 91000 : undefined)), 1, 2)).toEqual([1000, 2000, 3000]);
  });
  it('driver ahead is negative', () => {
    expect(gaps(synthetic(2, 3, 90000, (d, l) => (d === 2 && l === 1 ? 89500 : undefined)), 1, 2)[0]).toBe(-500);
  });
  it("stops at the reference's last lap", () => {
    const laps = synthetic(2, 5, 90000);
    laps[1] = laps[1].slice(0, 2);
    expect(gaps(laps, 1, 2)).toHaveLength(2);
  });
  it("stops at the driver's own last lap and copies position", () => {
    const laps = synthetic(2, 5, 90000);
    laps[2] = laps[2].slice(0, 2);
    const g = cumulativeGaps(laps, 1)[2];
    expect(g).toHaveLength(2);
    expect(g.map((p) => p.position)).toEqual([2, 2]);
    expect(g.map((p) => p.lap)).toEqual([1, 2]);
  });
  it('ignores duplicated lap rows (1988/1989 Brazil data)', () => {
    const laps = synthetic(2, 3, 90000, (d) => (d === 2 ? 91000 : undefined));
    for (const id of [1, 2]) laps[id] = laps[id].flatMap((l) => [l, l]);
    expect(gaps(laps, 1, 2)).toEqual([1000, 2000, 3000]);
  });
  it('real race: RUS retires in 2021 Abu Dhabi', () => {
    const laps = lapsByDriver(raceId(2021, 'Abu Dhabi'));
    const rusLaps = laps[847].length;
    const g = cumulativeGaps(laps, 847);
    for (const pts of Object.values(g)) {
      expect(pts.length).toBeLessThanOrEqual(rusLaps);
      for (const p of pts) expect(Number.isFinite(p.gapMs)).toBe(true);
    }
    expect(g[830].length).toBe(rusLaps);
  });
});

describe('gapTime', () => {
  it.each([
    [0, '0s'], [12400, '+12s'], [-3200, '−3s'], [65000, '+1:05'], [-65000, '−1:05'], [400, '0s'],
  ])('%i → %s', (ms, out) => expect(gapTime(ms)).toBe(out));
});
