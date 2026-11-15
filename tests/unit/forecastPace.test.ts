import { describe, it, expect } from 'vitest';
import { circuitNudge, eraOf, errorPool, similarityLookup, toMs, usableRatios, weightedForm } from '../../src/lib/forecastPace';
import type { PeriodData, TeamRatio } from '../../src/lib/types';

describe('forecast pace', () => {
  it('weightedForm weights recent races more', () => {
    expect(weightedForm([1.0, 1.01, 1.02])).toBeCloseTo(1.0118919, 6);
    expect(weightedForm([1.0, 1.01])).toBeNull();
  });
  it('usableRatios drops nulls and values more than 5% off', () => {
    const m = usableRatios([{ constructorId: 1, ratio: 0.99 }, { constructorId: 2, ratio: 1.06 }, { constructorId: 3, ratio: null }] as TeamRatio[]);
    expect([...m]).toEqual([[1, 0.99]]);
  });
  it('circuitNudge averages residuals at similar circuits, weighted by r', () => {
    // team 7 ratios: A 1.004, B 0.998, C 1.010, D 1.000 → median 1.002; residuals A +0.002, B −0.004
    const past = [[10, 1.004], [11, 0.998], [12, 1.010], [99, 1.000]].map(([c, v], i) => ({ raceId: i, circuitId: c, ratios: new Map([[7, v]]) }));
    const r = (_a: number, b: number) => ({ 10: 0.5, 11: 0.2, 12: 0.05, 99: 1 } as Record<number, number>)[b] ?? null;
    expect(circuitNudge(7, past, 99, r)).toBeCloseTo((0.15 * (0.5 * 0.002 + 0.2 * -0.004)) / 0.7, 9);
    expect(circuitNudge(8, past, 99, r)).toBe(0);
  });
  it('similarityLookup reads r by circuitId', () => {
    const p = { circuits: [{ circuitId: 5 }, { circuitId: 9 }], r: [[1, 0.4], [0.4, 1]] } as unknown as PeriodData;
    const r = similarityLookup(p);
    expect(r(5, 9)).toBe(0.4);
    expect(r(5, 77)).toBeNull();
  });
  it('eraOf splits at 2014, 2022 and 2026', () => {
    expect([2013, 2014, 2021, 2022, 2025, 2026, 2027].map(eraOf)).toEqual(['pre', '2014', '2014', '2022', '2022', '2026', '2026']);
  });
  it('errorPool uses earlier errors of the same era, topped up from before the era', () => {
    const log = [
      ...Array.from({ length: 120 }, (_, i) => ({ year: 2021, date: `2021-05-${String((i % 28) + 1).padStart(2, '0')}`, ms: 1 })),
      ...Array.from({ length: 30 }, () => ({ year: 2022, date: '2022-04-01', ms: 2 })),
      { year: 2022, date: '2022-06-01', ms: 3 },
    ];
    const pool = errorPool(log, 2022, '2022-05-01');
    expect(pool.filter((x) => x === 2)).toHaveLength(30);
    expect(pool.filter((x) => x === 1)).toHaveLength(70);
    expect(pool).not.toContain(3);
  });
  it('toMs is relative to a 90 s lap', () => { expect(toMs(0.995)).toBeCloseTo(-450, 6); });
});
