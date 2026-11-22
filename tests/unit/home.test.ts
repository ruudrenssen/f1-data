import { beforeAll, describe, expect, it } from 'vitest';
import { champTeaser, heroRaces, lapGapTeaser } from '../../src/lib/home';
import type { Driver, RaceFile } from '../../src/lib/types';
import { realInputs } from '../homeReal';

let real: ReturnType<typeof realInputs>;
beforeAll(() => { real = realInputs(); }, 120_000);

const drv = (driverId: number, code: string, grid = driverId): Driver => ({ driverId, code, name: code, constructorId: 1, constructorRef: 'mclaren', team: 'McLaren', hasLaps: true, grid, started: true });
function fakeRace(raceId: number, codes: string[]): RaceFile {
  const drivers = codes.map((c, i) => drv(i + 1, c));
  const laps = Object.fromEntries(drivers.map((d) => [String(d.driverId), [1, 2].map((lap) => ({ lap, ms: 90000 + d.driverId, position: d.driverId }))]));
  return { race: { raceId, year: 2000, round: 1, name: 'Test GP', date: '2000-01-01' }, drivers, laps, pits: [], stationary: [], retirements: [], neutralised: [] };
}

describe('heroRaces', () => {
  it('returns the four picked races, highlighted cars last in team colour', () => {
    const hero = heroRaces(real.races);
    expect(hero.map((h) => h.raceId)).toEqual([1073, 35, 1062, 847]);
    const ad = hero[0];
    expect(ad.laps).toBe(58);
    expect(ad.lines.slice(-2).map((l) => l.code).sort()).toEqual(['HAM', 'VER']);
    expect(ad.lines.at(-1)!.color).toMatch(/^#/);
    expect(ad.lines[0].color).toBeNull();
    expect(ad.lines.find((l) => l.code === 'VER')!.positions[0]).toBe(1);
  });
  it('skips races that are missing or lack the highlighted drivers', () => {
    expect(heroRaces([])).toEqual([]);
    expect(heroRaces([fakeRace(1073, ['AAA', 'BBB'])])).toEqual([]);
  });
});

describe('lapGapTeaser', () => {
  it('gives the winner and runner-up gap to the leader, Abu Dhabi 2021', () => {
    const g = lapGapTeaser(real.races.find((r) => r.race.raceId === 1073)!);
    expect(g.lines.map((l) => l.code)).toEqual(['VER', 'HAM']);
    expect(g.lines[0].finalGapS).toBe(0);
    expect(g.lines[1].finalGapS).toBeCloseTo(2.26, 1);
    expect(g.lines[0].gapsS[13]).toBeCloseTo(25.39, 1);
    expect(g.maxGapS).toBeCloseTo(25.39, 1);
  });
});

describe('champTeaser', () => {
  it('takes the top two of the 2021 drivers standings', () => {
    const c = champTeaser(real.championships.find((f) => f.year === 2021)!);
    expect(c.rounds).toBe(22);
    expect(c.first.code).toBe('VER');
    expect(c.first.points.at(-1)).toBe(395.5);
    expect(c.second.code).toBe('HAM');
    expect(c.second.points.at(-1)).toBe(387.5);
  });
});
