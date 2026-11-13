import { describe, it, expect } from 'vitest';
import { rankPartners } from '../../src/lib/circuitPartners';
import type { PeriodData } from '../../src/lib/types';

const periodWith = (r: (number | null)[][]): PeriodData => ({
  id: '2014', label: '', from: 2014, to: 2025, order: r.map((_, i) => i),
  circuits: r.map((_, i) => ({ circuitId: i + 1, ref: `c${i}`, name: `C${i}`, races: 5 })),
  r, n: r.map((row) => row.map(() => 20)),
});

describe('rankPartners', () => {
  it('ranks partners and skips nulls, self and zero', () => {
    const p = periodWith([
      [1, 0.5, -0.4, null, 0.2, 0],
      [0.5, 1, 0, 0, 0, 0], [-0.4, 0, 1, 0, 0, 0], [null, 0, 0, 1, 0, 0], [0.2, 0, 0, 0, 1, 0], [0, 0, 0, 0, 0, 1],
    ]);
    expect(rankPartners(p, 0)).toEqual({ similar: [{ index: 1, r: 0.5 }, { index: 4, r: 0.2 }], opposite: [{ index: 2, r: -0.4 }] });
  });
  it('limits each list to count', () => {
    const p = periodWith([[1, 0.1, 0.2, 0.3], [0.1, 1, 0, 0], [0.2, 0, 1, 0], [0.3, 0, 0, 1]]);
    expect(rankPartners(p, 0, 2).similar.map((x) => x.index)).toEqual([3, 2]);
  });
  it('returns empty lists when a row is all null', () => {
    const p = periodWith([[1, null], [null, 1]]);
    expect(rankPartners(p, 0)).toEqual({ similar: [], opposite: [] });
  });
});
