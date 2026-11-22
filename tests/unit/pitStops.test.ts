import { describe, it, expect } from 'vitest';
import { cleanStops, racePits, pitRows, seasonPitRows } from '../../src/lib/pitStops';
import type { Driver, RacePits } from '../../src/lib/types';

const driver = (driverId: number, constructorId: number): Driver => ({
  driverId, code: `D${driverId}`, name: `Driver ${driverId}`, constructorId, constructorRef: `t${constructorId}`, team: `Team ${constructorId}`, hasLaps: true, grid: driverId, started: true,
});

describe('cleanStops', () => {
  it('drops stops above the upper quartile + 1.5 × the interquartile range', () => {
    // Q1 = 2.5, Q3 = 3.2, fence = 4.25: the 5 s penalty stop and the 12 s wheel problem go.
    expect(cleanStops([2200, 2400, 2500, 2600, 2800, 3000, 3200, 5000, 12000])).toEqual([2200, 2400, 2500, 2600, 2800, 3000, 3200]);
  });
  it('keeps 3.3 s and drops 4.6 s and up at Austin 2024 (OpenF1 data)', () => {
    const austin = [2.2, 2.3, 2.5, 2.5, 2.5, 2.6, 2.6, 2.6, 2.6, 2.7, 2.7, 2.8, 2.9, 3.0, 3.0, 3.0, 3.0, 3.3, 4.6, 4.7, 6.9, 8.0, 12.5].map((s) => s * 1000);
    const kept = cleanStops(austin);
    expect(Math.max(...kept)).toBe(3300);
    expect(kept).toHaveLength(18);
  });
  it('drops stops of zero or less', () => {
    expect(cleanStops([0, 2400, 2500, 2600])).toEqual([2400, 2500, 2600]);
  });
  it('returns nothing for no stops', () => expect(cleanStops([])).toEqual([]));
});

describe('racePits', () => {
  const drivers = [driver(1, 10), driver(2, 10), driver(3, 20), driver(4, 30)];
  const stop = (driverId: number, ms: number) => ({ driverId, lap: 10, ms });
  it('gives each team the median of its clean stops, and the field median', () => {
    const stationary = [stop(1, 2000), stop(2, 2200), stop(1, 2300), stop(3, 2400), stop(3, 2500), stop(2, 2600), stop(4, 2700), stop(1, 15000)];
    const r = racePits({ drivers, stationary });
    expect(r.fieldMs).toBe(2400);
    expect(r.teams.find((t) => t.constructorId === 10)).toMatchObject({ constructorRef: 't10', team: 'Team 10', medianMs: 2250, stops: 4 });
    expect(r.teams.find((t) => t.constructorId === 20)).toMatchObject({ medianMs: 2450, stops: 2 });
  });
  it('lists teams without clean stops with a null median', () => {
    const r = racePits({ drivers, stationary: [stop(1, 2000)] });
    expect(r.teams.find((t) => t.constructorId === 30)).toMatchObject({ medianMs: null, stops: 0 });
  });
  it('has a null field median when there are no stationary times', () => {
    expect(racePits({ drivers, stationary: [] }).fieldMs).toBeNull();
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
