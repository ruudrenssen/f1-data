import { beforeAll, describe, it, expect } from 'vitest';
import { buildForecastFiles, buildForecastIndex } from '../../src/lib/forecast';
import { buildCircuitsFile } from '../../src/lib/circuitSimilarity';
import { usableRatios } from '../../src/lib/forecastPace';
import { buildRaceFiles, buildSeasonFiles, loadTables } from '../../src/lib/raceData';
import type { ForecastDriver, ForecastFile, ForecastRound, SeasonFile } from '../../src/lib/types';

let files: ForecastFile[];
let seasons: SeasonFile[];
beforeAll(() => {
  const t = loadTables();
  const races = buildRaceFiles(t);
  seasons = buildSeasonFiles(races);
  files = buildForecastFiles(t, races, seasons, buildCircuitsFile(t, races));
}, 240_000);
const round = (y: number, r: number) => files.find((f) => f.year === y)!.rounds.find((x) => x.round === r)!;

describe('forecast files', () => {
  it('covers 2014 to 2026', () => { expect(buildForecastIndex(files).seasons).toEqual(Array.from({ length: 13 }, (_, i) => 2014 + i)); });
  it('2026 Las Vegas is upcoming and based on 20 races', () => {
    const lv = round(2026, 21);
    expect(lv).toMatchObject({ raceId: 1189, done: false, basedOn: 20 });
    expect(lv.teams.length).toBeGreaterThanOrEqual(10);
    expect(lv.teams.every((t) => t.actualMs === null && t.lowMs < t.formMs + t.nudgeMs && t.highMs > t.formMs + t.nudgeMs)).toBe(true);
    expect(lv.drivers.every((d) => d.actual === null)).toBe(true);
  });
  it('upcoming GPs share the same form and differ only in the nudge', () => {
    const [lv, qa] = [round(2026, 21), round(2026, 22)];
    const form = (r: ForecastRound) => Object.fromEntries(r.teams.map((t) => [t.constructorId, t.formMs]));
    expect(form(qa)).toEqual(form(lv));
  });
  it('round 3 has no forecast', () => { expect(round(2026, 3)).toMatchObject({ basedOn: 2, teams: [], drivers: [] }); });
  it('a past GP has actual results', () => {
    const abu = round(2025, 24);
    expect(abu.done).toBe(true);
    expect(abu.drivers.some((d) => d.actual === 1)).toBe(true);
    expect(abu.teams.some((t) => t.actualMs !== null)).toBe(true);
  });
  it('teams sorted fastest first; drivers in predicted order', () => {
    const lv = round(2026, 21);
    const f = lv.teams.map((t) => t.formMs + t.nudgeMs);
    expect(f).toEqual([...f].sort((a, b) => a - b));
    expect(lv.drivers.map((d) => d.predicted)).toEqual(lv.drivers.map((_, i) => i + 1));
    expect(lv.similar.length).toBeLessThanOrEqual(3);
  });
  it('team forecasts beat knowing nothing', () => {
    for (const y of [2018, 2023, 2026]) {
      const a = files.find((f) => f.year === y)!.accuracy;
      expect(a.teamErrorMs!).toBeLessThan(0.7 * a.baselineErrorMs!);
    }
  });
  it('win and podium chances are calibrated', () => {
    const ds = files.flatMap((f) => f.rounds.filter((r) => r.done).flatMap((r) => r.drivers)).filter((d) => d.chances && d.actual != null);
    const check = (key: 'win' | 'podium', hit: (d: ForecastDriver) => boolean, edges: number[]) => {
      for (let i = 0; i < edges.length - 1; i++) {
        const g = ds.filter((d) => d.chances![key] >= edges[i] && d.chances![key] < edges[i + 1]);
        if (g.length < 20) continue;
        const p = g.reduce((s, d) => s + d.chances![key], 0) / g.length;
        const actual = g.filter(hit).length / g.length;
        expect(Math.abs(actual - p), `${key} ${edges[i]}–${edges[i + 1]}: forecast ${p.toFixed(3)}, actual ${actual.toFixed(3)}, n=${g.length}`)
          .toBeLessThanOrEqual(Math.max(0.05, 2 * Math.sqrt((p * (1 - p)) / g.length)));
      }
    };
    check('win', (d) => d.actual === 1 && !d.retired, [0, 0.1, 0.3, 0.6, 1.01]);
    check('podium', (d) => d.actual! <= 3 && !d.retired, [0, 0.2, 0.5, 0.8, 1.01]);
  });
  it('every forecast team has drivers in the forecast', () => {
    for (const f of files) for (const r of f.rounds) {
      const withDrivers = new Set(r.drivers.map((d) => d.constructorId));
      expect(r.teams.filter((t) => !withDrivers.has(t.constructorId)).map((t) => `${f.year} ${r.round} ${t.team}`)).toEqual([]);
    }
  });
  it('a team whose actual ratio is dropped has no actualMs', () => {
    let found = 0;
    for (const f of files) {
      const s = seasons.find((x) => x.year === f.year)!;
      for (const r of f.rounds.filter((x) => x.done && x.teams.length)) {
        const usable = usableRatios(s.races.find((x) => x.raceId === r.raceId)!.teams);
        for (const t of r.teams.filter((x) => !usable.has(x.constructorId))) { expect(t.actualMs).toBeNull(); found++; }
      }
    }
    expect(found).toBeGreaterThan(0);
  });
});
