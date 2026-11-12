import { describe, it, expect } from 'vitest';
import { cleanStops, racePits, pitRows, seasonPitRows, PIT_LOW, PIT_HIGH, PIT_MAX_MS } from '../../src/lib/pitStops';
import type { Driver, PitStop, RacePits } from '../../src/lib/types';

const driver = (driverId: number, constructorId: number): Driver => ({
  driverId, code: `D${driverId}`, name: `Driver ${driverId}`, constructorId, constructorRef: `t${constructorId}`, team: `Team ${constructorId}`, hasLaps: true,
});
const pit = (driverId: number, durationMs: number | null, stop = 1): PitStop => ({ driverId, stop, lap: 10 + stop, durationMs });

describe('cleanStops', () => {
  it('uses 0.8× and 1.3× the median as bounds', () => {
    expect(PIT_LOW).toBe(0.8);
    expect(PIT_HIGH).toBe(1.3);
  });
  it('drops stops far from the race median and keeps the rest', () => {
    expect(cleanStops([20000, 21000, 22000, 23000, 60000, 12000])).toEqual([20000, 21000, 22000, 23000]);
  });
  it('keeps stops exactly on the bounds', () => {
    expect(cleanStops([16000, 20000, 20000, 26000])).toEqual([16000, 20000, 20000, 26000]);
  });
  it('ignores stops over a minute (red flags) before taking the median', () => {
    expect(PIT_MAX_MS).toBe(60000);
    // Monaco 2024: most stops were made under the red flag and last ~40 minutes.
    expect(cleanStops([24000, 24200, 24400, 2_300_000, 2_350_000, 2_360_000, 2_370_000])).toEqual([24000, 24200, 24400]);
  });
  it('returns nothing for no stops', () => expect(cleanStops([])).toEqual([]));
});

describe('racePits', () => {
  const drivers = [driver(1, 10), driver(2, 10), driver(3, 20), driver(4, 30)];
  it('gives each team the median of its clean stops, and the field median', () => {
    const r = racePits({ drivers, pits: [pit(1, 20000), pit(2, 22000), pit(1, 90000, 2), pit(3, 24000), pit(3, null, 2)] });
    expect(r.fieldMs).toBe(22000);
    const t10 = r.teams.find((t) => t.constructorId === 10)!;
    expect(t10).toMatchObject({ constructorRef: 't10', team: 'Team 10', medianMs: 21000, stops: 2 });
    expect(r.teams.find((t) => t.constructorId === 20)).toMatchObject({ medianMs: 24000, stops: 1 });
  });
  it('lists teams without clean stops with a null median', () => {
    const r = racePits({ drivers, pits: [pit(1, 20000)] });
    expect(r.teams.find((t) => t.constructorId === 30)).toMatchObject({ medianMs: null, stops: 0 });
  });
  it('has a null field median when nobody stopped', () => {
    expect(racePits({ drivers, pits: [] }).fieldMs).toBeNull();
  });
});

const team = (constructorId: number, medianMs: number | null, stops = 1) => ({ constructorId, constructorRef: `t${constructorId}`, team: `Team ${constructorId}`, medianMs, stops });

describe('pitRows', () => {
  it('sorts fastest first and lists teams without stops as missing', () => {
    const { rows, missing } = pitRows({ fieldMs: 22000, teams: [team(1, 23000), team(2, null, 0), team(3, 21000)] });
    expect(rows.map((r) => [r.constructorId, r.ms])).toEqual([[3, 21000], [1, 23000]]);
    expect(missing).toEqual(['Team 2']);
  });
});

describe('seasonPitRows', () => {
  const races: RacePits[] = [
    { fieldMs: 20000, teams: [team(1, 19000, 2), team(2, 22000, 2)] }, // ratios 0.95, 1.10
    { fieldMs: 30000, teams: [team(1, 30000, 3), team(2, 30000, 1)] }, // ratios 1.00, 1.00
  ];
  it('is the average field median × the team average ratio', () => {
    const { rows } = seasonPitRows(races);
    // average field = 25000; team 1: 25000 × 0.975, team 2: 25000 × 1.05
    expect(rows.map((r) => r.constructorId)).toEqual([1, 2]);
    expect(rows[0].ms).toBeCloseTo(24375, 6);
    expect(rows[1].ms).toBeCloseTo(26250, 6);
  });
  it('adds up the stops over the season', () => {
    expect(seasonPitRows(races).rows.find((r) => r.constructorId === 1)!.stops).toBe(5);
  });
  it('does not penalise a team for missing a long pit lane race', () => {
    const { rows } = seasonPitRows([
      { fieldMs: 20000, teams: [team(1, 20000), team(2, 20000)] },
      { fieldMs: 30000, teams: [team(1, 30000), team(2, null, 0)] },
    ]);
    expect(rows[0].ms).toBeCloseTo(rows[1].ms, 6);
  });
  it('skips races without pit data and lists teams that never had a clean stop', () => {
    const { rows, missing } = seasonPitRows([{ fieldMs: null, teams: [team(1, null, 0)] }, { fieldMs: 20000, teams: [team(2, 20000), team(3, null, 0)] }]);
    expect(rows.map((r) => r.constructorId)).toEqual([2]);
    expect(rows[0].ms).toBeCloseTo(20000, 6);
    expect(missing.sort()).toEqual(['Team 1', 'Team 3']);
  });
});
