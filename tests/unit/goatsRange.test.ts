import { describe, it, expect, beforeAll } from 'vitest';
import { buildGoatsFile } from '../../src/lib/goats';
import { aggregateGoats, parseGoatsRange, rankEntries } from '../../src/lib/goatsRange';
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

describe('GOATS for a range of seasons', () => {
  let f: GoatsFile;
  beforeAll(() => { f = buildGoatsFile(loadTables()); });

  it('all time matches the old boards', () => {
    const b = aggregateGoats(f, 1950, 2026);
    expect(b.wins[0]).toMatchObject({ ref: 'hamilton', value: 106, starts: 400, firstYear: 2007, lastYear: 2026, constructorRef: 'mercedes' });
    expect(b.wins[1]).toMatchObject({ ref: 'michael_schumacher', value: 91 });
    expect(b.poles.slice(0, 3).map((e) => [e.ref, e.value])).toEqual([['hamilton', 108], ['michael_schumacher', 69], ['senna', 65]]);
    expect(b.dnfs.slice(0, 2).map((e) => [e.ref, e.value])).toEqual([['cesaris', 145], ['patrese', 144]]);
    expect(b.teamTitles[0]).toMatchObject({ ref: 'ferrari', value: 16 });
    expect(b.driverTitles.reduce((s, e) => s + e.value, 0)).toBe(76);
    expect(b.wins.find((e) => e.ref === 'fangio')).toMatchObject({ starts: 51, constructorRef: 'maserati' });
    // Moss drove two constructors' cars in one 1961 race: still one start.
    expect(b.wins.find((e) => e.ref === 'moss')).toMatchObject({ starts: 65 });
  });
  it('the 1980s: Prost 39 wins, Senna 42 poles', () => {
    const b = aggregateGoats(f, 1980, 1989);
    expect(b.wins[0]).toMatchObject({ ref: 'prost', value: 39, rank: 1 });
    expect(b.poles[0]).toMatchObject({ ref: 'senna', value: 42 });
    expect(b.wins[0].lastYear).toBe(1989);
  });
  it('2010–2026 titles: Hamilton 6, 2026 not counted', () => {
    const b = aggregateGoats(f, 2010, 2026);
    expect(b.driverTitles[0]).toMatchObject({ ref: 'hamilton', value: 6 });
    expect(b.driverTitles.reduce((s, e) => s + e.value, 0)).toBe(16);
  });
  it('no team titles before 1958', () => expect(aggregateGoats(f, 1950, 1957).teamTitles).toEqual([]));
  it('single season has one year', () => {
    expect(aggregateGoats(f, 1988, 1988).wins[0]).toMatchObject({ ref: 'senna', value: 8, firstYear: 1988, lastYear: 1988 });
  });
  it('win percentage: Fangio 47.1% all time, at least 10 starts', () => {
    const b = aggregateGoats(f, 1950, 2026);
    expect(b.winPct.slice(0, 3).map((e) => [e.ref, e.value, e.wins, e.starts])).toEqual([['fangio', 47.1, 24, 51], ['ascari', 40.6, 13, 32], ['clark', 34.7, 25, 72]]);
    expect(b.winPct.find((e) => e.ref === 'wallard')).toBeUndefined();
    expect(b.winPct.every((e) => e.starts >= 10)).toBe(true);
  });
  it('win percentage follows the range', () => {
    expect(aggregateGoats(f, 1980, 1989).winPct[0]).toMatchObject({ ref: 'prost', value: 25.7 });
    expect(aggregateGoats(f, 2026, 2026).winPct[0]).toMatchObject({ ref: 'antonelli', value: 45, wins: 9, starts: 20 });
  });
  it('parses and clamps the range', () => {
    const p = (q: string) => parseGoatsRange(new URLSearchParams(q), f);
    expect(p('')).toEqual({ from: 1950, to: 2026 });
    expect(p('from=1980&to=1989')).toEqual({ from: 1980, to: 1989 });
    expect(p('from=abc&to=1900')).toEqual({ from: 1950, to: 1950 });
    expect(p('from=1990&to=1980')).toEqual({ from: 1990, to: 1990 });
  });
});
