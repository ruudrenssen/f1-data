import { describe, it, expect, beforeAll } from 'vitest';
import { pearson, seasonResiduals, combine, similarity, clusterOrder, parseQualiTime, buildCircuitsFile, type TeamValue } from '../../src/lib/circuitSimilarity';
import { buildRaceFiles, loadTables } from '../../src/lib/raceData';
import type { CircuitsFile, PeriodData } from '../../src/lib/types';

const v = (circuitId: number, year: number, constructorId: number, value: number): TeamValue => ({ circuitId, year, constructorId, value });

/** Circuits 1 and 2 identical over 16 team-seasons; circuit 3 shares only 10 of them. */
function fixture(): TeamValue[] {
  const out: TeamValue[] = [];
  for (let i = 0; i < 16; i++) {
    const year = 2014 + (i >> 2), team = (i % 4) + 1, x = Math.sin(i + 1);
    out.push(v(1, year, team, x), v(2, year, team, x));
    if (i < 10) out.push(v(3, year, team, Math.cos(i)));
  }
  return out;
}

describe('pearson', () => {
  it('is 1 for a perfect line', () => expect(pearson([1, 2, 3], [2, 4, 6])).toBeCloseTo(1));
  it('is -1 for an inverted line', () => expect(pearson([1, 2, 3], [3, 2, 1])).toBeCloseTo(-1));
  it('is null without variance', () => expect(pearson([1, 1, 1], [1, 2, 3])).toBeNull());
});

describe('seasonResiduals', () => {
  it('drops values more than 5% off the field', () => {
    const out = seasonResiduals([v(1, 2020, 1, 1.06), v(1, 2020, 2, 0.94), v(1, 2020, 3, 1.05)]);
    expect(out.map((x) => x.constructorId)).toEqual([3]);
  });
  it('averages two races at one circuit in one season', () => {
    const out = seasonResiduals([v(1, 2020, 1, 1.0), v(1, 2020, 1, 1.02), v(2, 2020, 1, 1.03)]);
    expect(out).toHaveLength(2);
    expect(out.find((x) => x.circuitId === 1)!.value).toBeCloseTo(-0.01);
    expect(out.find((x) => x.circuitId === 2)!.value).toBeCloseTo(0.01);
  });
  it('subtracts the median per team and season, not across seasons', () => {
    const out = seasonResiduals([v(1, 2020, 1, 0.98), v(2, 2020, 1, 0.99), v(1, 2021, 1, 1.02), v(2, 2021, 1, 1.03)]);
    expect(out.find((x) => x.year === 2021 && x.circuitId === 2)!.value).toBeCloseTo(0.005);
  });
});

describe('combine', () => {
  it('averages race and quali, keeps a lone value', () => {
    const out = combine([v(1, 2020, 1, 0.02), v(2, 2020, 1, 0.04)], [v(1, 2020, 1, 0.0)]);
    expect(out.find((x) => x.circuitId === 1)!.value).toBeCloseTo(0.01);
    expect(out.find((x) => x.circuitId === 2)!.value).toBeCloseTo(0.04);
  });
});

describe('similarity', () => {
  it('correlates over shared team-seasons and nulls when n < 15', () => {
    const { r, n } = similarity(fixture(), [1, 2, 3]);
    expect(r[0][1]).toBeCloseTo(1);
    expect(n[0][1]).toBe(16);
    expect(r[0][2]).toBeNull();
    expect(n[0][2]).toBe(10);
    expect(r[0][0]).toBe(1);
  });
});

describe('clusterOrder', () => {
  it('puts alike circuits next to each other', () => {
    const r = [[1, -0.5, 0.8, -0.4], [-0.5, 1, -0.3, 0.7], [0.8, -0.3, 1, null], [-0.4, 0.7, null, 1]];
    const o = clusterOrder(r);
    expect(o).toHaveLength(4);
    expect(Math.abs(o.indexOf(0) - o.indexOf(2))).toBe(1);
    expect(Math.abs(o.indexOf(1) - o.indexOf(3))).toBe(1);
  });
});

describe('parseQualiTime', () => {
  it('parses m:ss.sss', () => expect(parseQualiTime('1:26.572')).toBe(86572));
  it('handles missing values', () => {
    expect(parseQualiTime(null)).toBeNull();
    expect(parseQualiTime('\\N')).toBeNull();
    expect(parseQualiTime('')).toBeNull();
  });
});

describe('circuits file from the real data', () => {
  let file: CircuitsFile;
  beforeAll(() => { const t = loadTables(); file = buildCircuitsFile(t, buildRaceFiles(t)); }, 120_000);
  const period = (id: string) => file.periods.find((p) => p.id === id)!;
  const r = (p: PeriodData, a: string, b: string) => {
    const i = p.circuits.findIndex((c) => c.ref === a), j = p.circuits.findIndex((c) => c.ref === b);
    return p.r[i][j];
  };
  it('has the three periods, default first, none past 2025', () => {
    expect(file.periods.map((p) => p.id)).toEqual(['2014', '2014-2021', '2022']);
    expect(Math.max(...file.periods.map((p) => p.to))).toBe(2025);
  });
  it('includes Las Vegas and leaves out Madrid', () => {
    expect(period('2014').circuits.some((c) => c.ref === 'vegas')).toBe(true);
    expect(period('2014').circuits.some((c) => c.ref === 'madring')).toBe(false);
  });
  it('finds Monza like Baku and unlike Zandvoort', () => {
    expect(r(period('2014'), 'monza', 'baku')!).toBeGreaterThan(0);
    expect(r(period('2014'), 'monza', 'zandvoort')!).toBeLessThan(0);
  });
  it('has square matrices and a full order', () => {
    for (const p of file.periods) {
      expect(p.r).toHaveLength(p.circuits.length);
      expect(p.n[0]).toHaveLength(p.circuits.length);
      expect([...p.order].sort((a, b) => a - b)).toEqual(p.circuits.map((_, i) => i));
    }
  });
  it('uses short names', () => expect(period('2014').circuits.find((c) => c.ref === 'hungaroring')!.name).toBe('Hungary'));
});
