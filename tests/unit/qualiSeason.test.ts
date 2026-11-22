import { describe, it, expect, beforeAll } from 'vitest';
import { formatAvg, seasonOrder } from '../../src/charts/qualiSeason';
import { buildQualifyingFiles } from '../../src/lib/qualifying';
import { loadTables } from '../../src/lib/raceData';
import type { QualiFile } from '../../src/lib/types';

describe('qualifying season chart helpers', () => {
  let f: QualiFile;
  beforeAll(() => { f = buildQualifyingFiles(loadTables()).find((x) => x.year === 2023)!; });

  it('gap order keeps the file order: VER first', () => expect(seasonOrder(f.drivers, 'gap')[0].label).toBe('VER'));
  it('gained order: lowest first (HUL −2.0), unfaded before faded, by average asc', () => {
    const o = seasonOrder(f.drivers, 'gained');
    expect(o[0].label).toBe('HUL');
    const firstFaded = o.findIndex((e) => e.faded);
    expect(o.slice(firstFaded).every((e) => e.faded)).toBe(true);
    const un = o.filter((e) => !e.faded).map((e) => e.gainedAvg!);
    expect(un).toEqual([...un].sort((a, b) => a - b));
  });
  it('leaves out entries without a finish from the gained chart', () => {
    const none = { ...f.drivers[0], gainedAvg: null, finishes: 0 };
    expect(seasonOrder([none, ...f.drivers.slice(1)], 'gained')).not.toContain(none);
  });
  it('leaves out entries without a gap from the gap chart', () => {
    const none = { ...f.drivers[0], gapMs: null };
    expect(seasonOrder([none], 'gap')).toEqual([]);
  });
  it('formats averages with one decimal and a sign', () => {
    expect(formatAvg(5)).toBe('+5.0'); expect(formatAvg(-1.84)).toBe('−1.8'); expect(formatAvg(0.02)).toBe('0.0');
  });
});
