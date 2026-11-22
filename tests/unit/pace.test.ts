import { describe, it, expect } from 'vitest';
import { cleanLaps, teamRatios } from '../../src/lib/pace';
import type { Driver, Lap } from '../../src/lib/types';

const laps = (n: number, ms = 90000, over: Record<number, number> = {}): Lap[] =>
  Array.from({ length: n }, (_, i) => ({ lap: i + 1, ms: over[i + 1] ?? ms, position: 1 }));
const lapNums = (ls: Lap[]) => ls.map((l) => l.lap);

describe('cleanLaps', () => {
  it('drops lap 1', () => expect(lapNums(cleanLaps(laps(4), [], []))).toEqual([2, 3, 4]));
  it('drops pit-in and pit-out laps', () => {
    expect(lapNums(cleanLaps(laps(12), [10], []))).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 12]);
  });
  it('drops neutralised laps and the restart lap', () => {
    expect(lapNums(cleanLaps(laps(8), [], [{ from: 4, to: 5 }]))).toEqual([2, 3, 7, 8]);
  });
  it('drops laps over 107% of the driver median and keeps 106%', () => {
    expect(lapNums(cleanLaps(laps(6, 90000, { 3: 90000 * 1.08, 5: 90000 * 1.06 }), [], []))).toEqual([2, 4, 5, 6]);
  });
  it('works without any pit data (pre-1994)', () => {
    expect(lapNums(cleanLaps(laps(5, 90000, { 4: 200000 }), [], []))).toEqual([2, 3, 5]);
  });
});

const driver = (driverId: number, constructorId: number): Driver => ({
  driverId, code: `D${driverId}`, name: `Driver ${driverId}`, constructorId,
  constructorRef: `team_${constructorId}`, team: `Team ${constructorId}`, hasLaps: true, grid: driverId, started: true,
});

describe('teamRatios', () => {
  it('puts the faster team below 1 and the slower above', () => {
    const race = {
      drivers: [driver(1, 1), driver(2, 1), driver(3, 2), driver(4, 2)],
      laps: { 1: laps(20, 89550), 2: laps(20, 89550), 3: laps(20, 90450), 4: laps(20, 90450) },
      pits: [], neutralised: [],
    };
    const r = teamRatios(race);
    const a = r.find((t) => t.constructorId === 1)!.ratio!;
    const b = r.find((t) => t.constructorId === 2)!.ratio!;
    expect(a).toBeLessThan(1);
    expect(b).toBeGreaterThan(1);
    expect(b - a).toBeCloseTo(0.01, 4);
  });
  it('gives null to a team without clean laps', () => {
    const race = { drivers: [driver(1, 1), driver(2, 2)], laps: { 1: laps(20), 2: laps(1) }, pits: [], neutralised: [] };
    expect(teamRatios(race).find((t) => t.constructorId === 2)!.ratio).toBeNull();
  });
});
