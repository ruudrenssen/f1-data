import { describe, it, expect } from 'vitest';
import { formatGain, placesGained, positionSeries } from '../../src/lib/positions';
import type { Driver, RaceFile } from '../../src/lib/types';

const d = (driverId: number, grid: number, started = true, hasLaps = started): Driver =>
  ({ driverId, code: `D${driverId}`, name: `D${driverId}`, constructorId: driverId, constructorRef: 'x', team: 'X', hasLaps, grid, started });

describe('positionSeries', () => {
  const race: Pick<RaceFile, 'drivers' | 'laps'> = {
    drivers: [d(1, 2), d(2, 1), d(3, 0), d(4, 3), d(5, 0, false), d(6, 4, true, false)],
    laps: {
      1: [{ lap: 1, ms: 1, position: 1 }, { lap: 2, ms: 1, position: 2 }],
      2: [{ lap: 1, ms: 1, position: 2 }, { lap: 2, ms: 1, position: 1 }],
      3: [{ lap: 1, ms: 1, position: 4 }],
      4: [{ lap: 1, ms: 1, position: 3 }],
    },
  };
  const { starters, series } = positionSeries(race);

  it('ranks the grid, pit lane starters last', () => {
    expect([1, 2, 3, 4, 6].map((id) => series.get(id)![0])).toEqual([
      { lap: 0, position: 2 }, { lap: 0, position: 1 }, { lap: 0, position: 5 }, { lap: 0, position: 3 }, { lap: 0, position: 4 },
    ]);
  });
  it('leaves out non-starters', () => {
    expect(series.has(5)).toBe(false);
    expect(starters).toBe(5);
  });
  it('follows the lap positions after lap 0', () => {
    expect(series.get(1)).toEqual([{ lap: 0, position: 2 }, { lap: 1, position: 1 }, { lap: 2, position: 2 }]);
  });
  it('gives a lap-1 retirement only its grid point', () => {
    expect(series.get(6)).toEqual([{ lap: 0, position: 4 }]);
  });
  it('orders several pit lane starters by results order', () => {
    const r = positionSeries({ drivers: [d(1, 0), d(2, 1), d(3, 0)], laps: {} });
    expect([1, 2, 3].map((id) => r.series.get(id)![0].position)).toEqual([2, 1, 3]);
  });
});

describe('placesGained / formatGain', () => {
  it('counts from lap 0', () => {
    const s = [{ lap: 0, position: 5 }, { lap: 1, position: 2 }];
    expect(placesGained(s, 1)).toBe(3);
    expect(placesGained(s, 7)).toBeNull();
  });
  it('formats', () => {
    expect(formatGain(3)).toBe('+3');
    expect(formatGain(-2)).toBe('−2');
    expect(formatGain(0)).toBe('±0');
  });
});

describe('review fixes', () => {
  it('skips lap 0 when the race has no grid data', () => {
    const r = positionSeries({ drivers: [d(1, 0), d(2, 0)], laps: { 1: [{ lap: 1, ms: 1, position: 2 }], 2: [{ lap: 1, ms: 1, position: 1 }] } });
    expect(r.hasGrid).toBe(false);
    expect(r.series.get(1)).toEqual([{ lap: 1, position: 2 }]);
  });
  it('sizes the axis to the largest lap position when it exceeds the starters', () => {
    const r = positionSeries({ drivers: [d(1, 1), d(2, 2)], laps: { 1: [{ lap: 1, ms: 1, position: 3 }] } });
    expect(r.starters).toBe(2);
    expect(r.places).toBe(3);
  });
});
