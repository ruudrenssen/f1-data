import { describe, it, expect, beforeAll } from 'vitest';
import { buildQualiRaces, buildQualifyingFiles, buildQualifyingIndex } from '../../src/lib/qualifying';
import { loadTables, type Tables } from '../../src/lib/raceData';
import type { QualiFile, QualiRace } from '../../src/lib/types';

let t: Tables;
let races: QualiRace[];
beforeAll(() => { t = loadTables(); races = buildQualiRaces(t); });
const race = (y: number, name: string) => races.find((r) => r.date.startsWith(String(y)) && r.name.includes(name))!;

describe('per-race qualifying', () => {
  it('2025 Abu Dhabi: VER fastest with gap 0, NOR +201 ms, ANT +687 from a Q1 lap', () => {
    const r = race(2025, 'Abu Dhabi');
    expect(r.rows[0]).toMatchObject({ code: 'VER', position: 1, bestMs: 82207, gapMs: 0, lastSession: 3, finish: 1, gained: 0 });
    expect(r.rows.find((x) => x.code === 'NOR')).toMatchObject({ gapMs: 201, finish: 3, gained: -1 });
    expect(r.rows.find((x) => x.code === 'ANT')).toMatchObject({ gapMs: 687, lastSession: 2 });
    expect(r.cuts).toEqual([10, 15]);
  });
  it('2008 Brazil: Kovalainen Q2 lap is fastest, so pole-sitter Massa shows +62 ms', () => {
    const r = race(2008, 'Brazil');
    expect(r.rows[0]).toMatchObject({ code: 'MAS', gapMs: 62 });
    expect(r.rows.find((x) => x.code === 'KOV')!.gapMs).toBe(0);
  });
  it('2024 Azerbaijan: GAS at P20 has a Q2 time, so is tagged Q2; cuts stay [10, 15]', () => {
    const r = race(2024, 'Azerbaijan');
    expect(r.rows.at(-1)).toMatchObject({ code: 'GAS', position: 20, lastSession: 2, tag: 2 });
    expect(r.rows.filter((x) => x.tag !== null)).toHaveLength(1);
    expect(r.cuts).toEqual([10, 15]);
    const tsu = r.rows.find((x) => x.code === 'TSU')!;
    expect(tsu).toMatchObject({ finish: null, gained: null });
    expect(tsu.status).not.toBeNull();
  });
  it('no dividers or tags before 2006', () => {
    const r = race(2005, 'Monaco');
    expect(r.cuts).toEqual([]);
    expect(r.rows.every((x) => x.tag === null)).toBe(true);
  });
  it('every gap is >= 0 and every race with times has a 0 gap', () => {
    expect(races.every((r) => r.rows.every((x) => x.gapMs == null || x.gapMs >= 0))).toBe(true);
    expect(races.filter((r) => r.rows.some((x) => x.bestMs != null)).every((r) => r.rows.some((x) => x.gapMs === 0))).toBe(true);
  });
  it('2026 Brazil has positions but no times: order kept, no gaps, no cuts', () => {
    const r = race(2026, 'Brazil');
    expect(r.rows.map((x) => x.position).slice(0, 3)).toEqual([1, 2, 3]);
    expect(r.rows.every((x) => x.gapMs === null)).toBe(true);
    expect(r.cuts).toEqual([]);
  });
  it('2025 Abu Dhabi TSU reached Q3 without a time: no tag, cut stays at 10', () =>
    expect(race(2025, 'Abu Dhabi').rows.find((x) => x.code === 'TSU')).toMatchObject({ position: 10, lastSession: 2, tag: null }));
  it('a result without a qualifying row is listed after all timed rows', () => {
    expect(races.flatMap((r) => r.rows).filter((x) => x.position === null).length).toBeGreaterThan(0);
    for (const r of races) {
      const i = r.rows.findIndex((x) => x.bestMs === null);
      if (i >= 0) expect(r.rows.slice(i).every((x) => x.bestMs === null)).toBe(true);
    }
  });
  it('a race without results has null status and gained', () => {
    const r = buildQualiRaces({ ...t, results: t.results.filter((x) => x.raceId !== '1137') }).find((x) => x.raceId === 1137)!;
    expect(r.rows.length).toBe(20);
    expect(r.rows.every((x) => x.status === null && x.gained === null && x.finish === null)).toBe(true);
  });
  it('has the 34 races of 1996–2002 that are in the data', () =>
    expect(races.filter((r) => +r.date.slice(0, 4) >= 1996 && +r.date.slice(0, 4) <= 2002)).toHaveLength(34));
});

describe('qualifying season files', () => {
  let files: QualiFile[];
  const f = (y: number) => files.find((x) => x.year === y)!;
  beforeAll(() => { files = buildQualifyingFiles(t); });

  it('2023 drivers: VER best (0 ms median), LEC 225, ZHO 2091', () => {
    const d = f(2023).drivers;
    expect(d[0]).toMatchObject({ ref: 'max_verstappen', label: 'VER', gapMs: 0, races: 22 });
    expect(Math.round(d.find((e) => e.label === 'LEC')!.gapMs!)).toBe(225);
    expect(Math.round(d.find((e) => e.label === 'ZHO')!.gapMs!)).toBe(2091);
  });
  it('2023 teams: Red Bull first, labelled by team name', () => expect(f(2023).teams[0]).toMatchObject({ ref: 'red_bull', label: 'Red Bull', constructorRef: 'red_bull' }));
  it('2023 PER gained most per finish: +5.0 over 20 finishes, total 100', () =>
    expect(f(2023).drivers.find((e) => e.label === 'PER')).toMatchObject({ gainedAvg: 5, finishes: 20, gainedTotal: 100 }));
  it('2023 LAW (5 of 22 races) is faded and after all full-timers', () => {
    const d = f(2023).drivers;
    expect(d.find((e) => e.label === 'LAW')!.faded).toBe(true);
    const firstFaded = d.findIndex((e) => e.faded);
    expect(d.slice(firstFaded).every((e) => e.faded)).toBe(true);
  });
  it('unfaded drivers are sorted by gap, best first', () => {
    const g = f(2023).drivers.filter((e) => !e.faded).map((e) => e.gapMs!);
    expect(g).toEqual([...g].sort((a, b) => a - b));
  });
  it('best and worst single gap bracket the median', () => {
    const e = f(2023).drivers.find((x) => x.label === 'LEC')!;
    expect(e.bestGapMs!).toBeLessThanOrEqual(e.gapMs!); expect(e.worstGapMs!).toBeGreaterThanOrEqual(e.gapMs!);
  });
  it('2001 is thin: 1 of 17 races, everything faded', () => {
    expect(f(2001)).toMatchObject({ thin: true, totalRaces: 17 });
    expect(f(2001).races).toHaveLength(1);
    expect(f(2001).drivers.every((e) => e.faded)).toBe(true);
  });
  it('2026 is not thin: 20 of 23', () => expect(f(2026)).toMatchObject({ thin: false, totalRaces: 23 }));
  it('index lists 1994–2026 with race counts', () => {
    const idx = buildQualifyingIndex(files);
    expect(idx.seasons[0].year).toBe(1994);
    expect(idx.seasons.at(-1)).toEqual({ year: 2026, races: 20, totalRaces: 23 });
  });
});
