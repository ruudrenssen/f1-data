import { describe, it, expect, beforeAll } from 'vitest';
import { buildGridFile, MIN_GRID_RACES } from '../../src/lib/gridSlot';
import { periodAverage, rankCircuits, slotPoints, slotSeries } from '../../src/lib/gridView';
import { loadTables } from '../../src/lib/raceData';
import { wilson } from '../../src/lib/stats';
import type { GridFile, GridPeriod, SlotCounts } from '../../src/lib/types';

const slots = (over: Partial<Record<number, Partial<SlotCounts>>> = {}): SlotCounts[] =>
  Array.from({ length: 10 }, (_, i) => ({ slot: i + 1, starts: 10, wins: 0, podiums: 0, ...over[i + 1] }));

describe('wilson', () => {
  it('wilson at the edges', () => {
    const [lo0, hi0] = wilson(0, 12);
    expect(lo0).toBe(0);
    expect(hi0).toBeGreaterThan(0.05);
    const [lo1, hi1] = wilson(12, 12);
    expect(hi1).toBe(1);
    expect(lo1).toBeLessThan(0.95);
  });
  it('16 of 26 is about 49–73%', () => {
    const [lo, hi] = wilson(16, 26);
    expect(lo).toBeCloseTo(0.49, 2);
    expect(hi).toBeCloseTo(0.73, 2);
  });
});

describe('gridView on synthetic data', () => {
  const period: GridPeriod = {
    id: 'x', label: 'X', from: 2000, races: 30,
    overall: slots({ 1: { starts: 30, wins: 15, podiums: 20 } }),
    circuits: [
      { ref: 'b', name: 'Bravo', races: 10, slots: slots({ 1: { wins: 5 } }), furthestWinner: null },
      { ref: 'a', name: 'Alpha', races: 10, slots: slots({ 1: { wins: 5 } }), furthestWinner: null },
      { ref: 'c', name: 'Charlie', races: 10, slots: slots({ 1: { wins: 10 } }), furthestWinner: null },
    ],
  };
  it('rankCircuits orders ties by name', () => {
    expect(rankCircuits(period, 'win').map((r) => r.ref)).toEqual(['c', 'a', 'b']);
  });
  it('marks stand-outs strictly', () => {
    const rows = rankCircuits(period, 'win');
    expect(periodAverage(period, 'win')).toBe(0.5);
    expect(rows[0].standout).toBe('above');
    expect(rows[1].standout).toBeNull();
    const atAvg = { ...period, overall: slots({ 1: { starts: 1e6, wins: rows[0].lo * 1e6 } }) };
    expect(rankCircuits(atAvg, 'win')[0].standout).toBeNull();
  });
  it('slotSeries keeps a gap where a slot has no starts', () => {
    const s = slotSeries(slots({ 7: { starts: 0 } }), 'win');
    expect(s).toHaveLength(10);
    expect(s[6]).toBeNull();
    expect(s[5]).toMatchObject({ slot: 6 });
  });
  it('slotPoints omits slots without starts', () => {
    const pts = slotPoints(slots({ 7: { starts: 0 } }), 'win');
    expect(pts.map((p) => p.slot)).toEqual([1, 2, 3, 4, 5, 6, 8, 9, 10]);
  });
});

describe('grid file from the real data', () => {
  let g: GridFile;
  const period = (id: string) => g.periods.find((p) => p.id === id)!;
  const circuit = (id: string, ref: string) => period(id).circuits.find((c) => c.ref === ref)!;
  beforeAll(() => { g = buildGridFile(loadTables()); });

  it('periods', () => {
    expect(g.periods.map((p) => [p.id, p.label])).toEqual([['all', 'All time'], ['1983', 'Since 1983'], ['2000', 'Since 2000'], ['2014', 'Since 2014']]);
    expect(period('all').circuits).toHaveLength(40);
    expect(period('2000').circuits).toHaveLength(26);
    expect(period('2014').circuits).toHaveLength(19);
  });
  it('since 2000 Monaco and Monza', () => {
    const monaco = circuit('2000', 'monaco');
    expect(monaco.races).toBe(26);
    expect(monaco.name).toBe('Monaco');
    expect(monaco.slots[0]).toEqual({ slot: 1, starts: 26, wins: 16, podiums: 20 });
    const monza = circuit('2000', 'monza');
    expect(monza.races).toBe(27);
    expect(monza.slots[0]).toEqual({ slot: 1, starts: 27, wins: 16, podiums: 22 });
    expect(period('2000').overall[0]).toMatchObject({ starts: 521, wins: 272 });
  });
  it('all time', () => {
    expect(period('all').overall[0]).toMatchObject({ starts: 1167, wins: 510 });
    expect(circuit('all', 'monaco').furthestWinner).toEqual({ slot: 14, year: 1996, driver: 'Olivier Panis', race: 'Monaco Grand Prix' });
    expect(circuit('2014', 'hungaroring').furthestWinner).toEqual({ slot: 10, year: 2022, driver: 'Max Verstappen', race: 'Hungarian Grand Prix' });
  });
  it('every circuit has at least 8 races and 10 slots', () => {
    for (const p of g.periods) for (const c of p.circuits) {
      expect(c.races).toBeGreaterThanOrEqual(MIN_GRID_RACES);
      expect(c.slots.map((s) => s.slot)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    }
  });
  it('since 2000 ranking', () => {
    const rows = rankCircuits(period('2000'), 'win');
    const i = (ref: string) => rows.findIndex((r) => r.ref === ref);
    expect(i('monaco')).toBeLessThan(i('silverstone'));
    expect(rows[i('silverstone')]).toMatchObject({ k: 9, n: 28, standout: 'below' });
  });
});
