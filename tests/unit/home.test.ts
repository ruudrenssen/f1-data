import { beforeAll, describe, expect, it } from 'vitest';
import { buildHomeFile, latestCalendar, champTeaser, circuitTeaser, forecastTeaser, goatsTeaser, gridTeaser, headlineSeconds, heroRaces, lapGapTeaser, pitTeaser, progressTeaser, qualiTeaser } from '../../src/lib/home';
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

describe('progressTeaser', () => {
  it('compares the first and latest race of 2026, biggest loss first', () => {
    const p = progressTeaser(real.seasons, real.races)!;
    expect(p.year).toBe(2026);
    expect(p.gainer.team).toBe('Cadillac');
    expect(p.gainer.ms).toBeGreaterThan(-1010);
    expect(p.gainer.ms).toBeLessThan(-1000);
    expect(p.rows[0].team).toBe('Ferrari');
  });
  it('falls back to the previous season when the latest has one race with pace', () => {
    const only2026 = real.seasons.filter((s) => s.year <= 2026).map((s) => (s.year === 2026 ? { ...s, races: s.races.slice(0, 1) } : s));
    expect(progressTeaser(only2026, real.races)!.year).toBe(2025);
  });
});

describe('pitTeaser', () => {
  it('finds the fastest stop since 2024 and the 2025 team order', () => {
    const p = pitTeaser(real.races, real.seasons, real.goats.lastCompleteSeason)!;
    expect(p.fastest.ms).toBe(1800);
    expect(p.fastest.driver).toBe('Piastri');
    expect(p.fastest.year).toBe(2025);
    expect(p.year).toBe(2025);
    expect(p.rows.length).toBeGreaterThan(8);
    expect(p.rows[0].ms).toBeLessThanOrEqual(p.rows[1].ms);
  });
});

describe('qualiTeaser', () => {
  it('ranks 2026 qualifiers by median gap', () => {
    const q = qualiTeaser(real.qualifying)!;
    expect(q.year).toBe(2026);
    expect(q.best.code).toBe('ANT');
    expect(q.best.name).toBe('Andrea Kimi Antonelli');
    expect(q.best.gapMs).toBeCloseTo(106, -1);
    expect(q.rows).toHaveLength(8);
  });
});

describe('forecastTeaser', () => {
  it('uses the next unraced round', () => {
    const f = forecastTeaser(real.forecasts)!;
    expect(f.upcoming).toBe(true);
    expect(f.circuit).toBe('Las Vegas');
    expect(f.rows[0].team).toBe('Mercedes');
    expect(f.favourite.win).toBeGreaterThan(0);
  });
  it('falls back to the last round when every round is done', () => {
    const last = real.forecasts.at(-1)!;
    const done = { ...last, rounds: last.rounds.map((r) => ({ ...r, done: true })) };
    const f = forecastTeaser([done])!;
    expect(f.upcoming).toBe(false);
    expect(f.round).toBe(last.rounds.at(-1)!.round);
  });
});

describe('headlineSeconds', () => {
  it('spells out a whole second', () => {
    expect(headlineSeconds(1005)).toBe('a second');
    expect(headlineSeconds(-527)).toBe('0.5 s');
  });
});

describe('gridTeaser', () => {
  it('ranks circuits on the latest calendar by pole win %, since 2000', () => {
    const g = gridTeaser(real.grid, real.forecasts, real.circuits)!;
    expect(g.top.pct).toBe(71);
    expect(g.bottom.name).toBe('Silverstone');
    expect(g.bottom.pct).toBe(32);
    expect(g.rows).toHaveLength(5);
  });

  it('shows the two extremes at top and bottom with roughly even steps between', () => {
    const g = gridTeaser(real.grid, real.forecasts, real.circuits)!;
    const pcts = g.rows.map((r) => r.pct);
    expect(g.rows[0]).toEqual(g.top);
    expect(g.rows.at(-1)).toEqual(g.bottom);
    expect(new Set(g.rows.map((r) => r.name)).size).toBe(5);
    for (let i = 1; i < pcts.length; i++) expect(pcts[i]).toBeLessThanOrEqual(pcts[i - 1]);
    const step = (g.top.pct - g.bottom.pct) / 4;
    // Each middle row sits close to its even step (within half a step).
    for (let k = 1; k <= 3; k++) expect(Math.abs(pcts[k] - (g.top.pct - k * step))).toBeLessThanOrEqual(step / 2);
  });
});

describe('goatsTeaser', () => {
  it('lists the top 8 race winners', () => {
    const g = goatsTeaser(real.goats);
    expect(g.rows).toHaveLength(8);
    expect(g.rows[0]).toMatchObject({ name: 'Lewis Hamilton', wins: 106 });
  });
});

describe('circuitTeaser', () => {
  it('builds a small Monza network from the 2014–2025 similarity', () => {
    const c = circuitTeaser(real.circuits, latestCalendar(real.forecasts, real.circuits))!;
    expect(c.nodes.map((n) => n.ref)).not.toContain('sochi');
    expect(c.anchor).toBe('Monza');
    expect(c.partner.r).toBeGreaterThan(0);
    expect(c.opposite.r).toBeLessThan(0);
    expect(c.nodes.length).toBeLessThanOrEqual(6);
    for (const l of c.links) expect(Math.abs(l.r)).toBeGreaterThanOrEqual(0.2);
  });
});

describe('buildHomeFile', () => {
  it('fills every chapter and stays small', () => {
    const h = buildHomeFile(real);
    for (const k of ['gap', 'progress', 'stops', 'circuits', 'champ', 'quali', 'grid', 'forecast', 'goats'] as const) expect(h[k]).not.toBeNull();
    expect(h.hero).toHaveLength(4);
    expect(JSON.stringify(h).length).toBeLessThan(150_000);
  });
});

describe('buildHomeFile hero fallback', () => {
  it('uses the latest race when none of the picks are in the data', () => {
    const races = real.races.filter((r) => r.race.year === 2026);
    const h = buildHomeFile({ ...real, races });
    expect(h.hero).toHaveLength(1);
    expect(h.hero[0].raceId).toBe(races.at(-1)!.race.raceId);
  });
});

describe('forecastTeaser early in a season', () => {
  it('uses the last forecast with team pace when the next round has none', () => {
    const last = real.forecasts.at(-1)!;
    const early = { ...last, year: last.year + 1, rounds: last.rounds.slice(0, 3).map((r) => ({ ...r, done: false, teams: [], drivers: [] })) };
    const f = forecastTeaser([...real.forecasts, early])!;
    expect(f).not.toBeNull();
    expect(f.upcoming).toBe(false);
    expect(f.year).toBe(last.year);
    expect(f.rows.length).toBeGreaterThan(1);
  });
});
