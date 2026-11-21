import { describe, it, expect, beforeAll } from 'vitest';
import { buildQualiRaces } from '../../src/lib/qualifying';
import { loadTables, type Tables } from '../../src/lib/raceData';
import type { QualiRace } from '../../src/lib/types';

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
