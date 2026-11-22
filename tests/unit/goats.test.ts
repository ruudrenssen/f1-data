import { describe, it, expect, beforeAll } from 'vitest';
import { buildGoatsFile, rankEntries } from '../../src/lib/goats';
import { loadTables } from '../../src/lib/raceData';
import type { GoatsFile } from '../../src/lib/types';

describe('rankEntries', () => {
  it('ranks with shared places', () => {
    expect(rankEntries([{ name: 'b', value: 5 }, { name: 'a', value: 5 }, { name: 'c', value: 3 }, { name: 'd', value: 0 }])
      .map((e) => [e.name, e.rank])).toEqual([['a', 1], ['b', 1], ['c', 3]]);
  });
  it('keeps everyone tied with the last place', () => {
    expect(rankEntries([{ name: 'a', value: 3 }, { name: 'b', value: 2 }, { name: 'c', value: 2 }], 2)).toHaveLength(3);
  });
});

describe('GOATS from the real data', () => {
  let g: GoatsFile;
  beforeAll(() => { g = buildGoatsFile(loadTables()); });

  it('wins: Hamilton 106, Michael Schumacher 91', () => {
    expect(g.wins.slice(0, 2).map((e) => [e.ref, e.value, e.rank])).toEqual([['hamilton', 106, 1], ['michael_schumacher', 91, 2]]);
  });
  it('poles: Hamilton 108, then Schumacher 69 and Senna 65', () => {
    expect(g.poles.slice(0, 3).map((e) => [e.ref, e.value])).toEqual([['hamilton', 108], ['michael_schumacher', 69], ['senna', 65]]);
  });
  it('dnfs: de Cesaris leads with 145, non-starters (positionText W/F) are not DNFs', () => {
    expect(g.dnfs.slice(0, 2).map((e) => [e.ref, e.value, e.rank])).toEqual([['cesaris', 145, 1], ['patrese', 144, 2]]);
    expect(g.dnfs.find((e) => e.ref === 'barrichello')!.value).toBe(96);
  });
  it('titles stop at the last completed season', () => {
    expect(g.lastCompleteSeason).toBe(2025);
    expect(g.driverTitles.slice(0, 2).map((e) => [e.ref, e.value, e.rank])).toEqual([['hamilton', 7, 1], ['michael_schumacher', 7, 1]]);
    expect(g.driverTitles.reduce((s, e) => s + e.value, 0)).toBe(76);
    expect(g.teamTitles[0]).toMatchObject({ ref: 'ferrari', value: 16, rank: 1 });
    expect(g.teamTitles.reduce((s, e) => s + e.value, 0)).toBe(68);
  });
  it('driver details: Hamilton 2007–2026, 400 starts, Mercedes colour', () => {
    expect(g.wins[0]).toMatchObject({ name: 'Lewis Hamilton', firstYear: 2007, lastYear: 2026, starts: 400, constructorRef: 'mercedes' });
  });
  it('counts a 1950s driver once per race', () => {
    expect(g.wins.find((e) => e.ref === 'fangio')).toMatchObject({ starts: 51, firstYear: 1950, lastYear: 1958, constructorRef: 'maserati' });
  });
  it('every list is at most 25 plus ties and sorted by rank', () => {
    for (const l of [g.wins, g.poles, g.dnfs, g.driverTitles, g.teamTitles]) {
      expect(l.filter((e) => e.rank <= 25).length).toBe(l.length);
      expect(l.map((e) => e.rank)).toEqual([...l.map((e) => e.rank)].sort((a, b) => a - b));
    }
  });
});
