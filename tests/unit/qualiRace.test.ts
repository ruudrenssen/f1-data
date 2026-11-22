import { describe, it, expect } from 'vitest';
import { formatGained, formatGap, gapCap } from '../../src/charts/qualiRace';
import type { QualiRow } from '../../src/lib/types';

const row = (gapMs: number | null) => ({ gapMs }) as QualiRow;

describe('qualifying race chart helpers', () => {
  const g = (gained: number | null, finish: number | null, status: string | null) => ({ gained, finish, status });
  it('formats places gained', () => {
    expect(formatGained(g(3, 2, 'Finished'), true)).toBe('▲3');
    expect(formatGained(g(-1, 3, 'Finished'), true)).toBe('▼1');
    expect(formatGained(g(0, 1, 'Finished'), true)).toBe('0');
    expect(formatGained(g(null, null, 'Engine'), true)).toBe('DNF');
  });
  it('shows — only when the whole race has no result yet', () => expect(formatGained(g(null, null, null), false)).toBe('—'));
  it('a finisher without a qualifying position shows the finish, not DNF (2011 Belgium MSC)', () =>
    expect(formatGained(g(null, 5, 'Finished'), true)).toBe('P5'));
  it('a driver without a result in a race that was run shows DNS (2025 Spain STR)', () =>
    expect(formatGained(g(null, null, null), true)).toBe('DNS'));
  it('formats gaps in seconds with three decimals', () => {
    expect(formatGap(201)).toBe('+0.201');
    expect(formatGap(1114)).toBe('+1.114');
  });
  it('caps the axis at twice the 75th percentile gap, at least 1.5 s', () => {
    expect(gapCap([0, 100, 200, 300, 400].map(row))).toBe(1500);
    const wet = [0, 500, 900, 1000, 1200, 1300, 1400, 12000].map(row);
    expect(gapCap(wet)).toBe(2 * 1325);
    expect(gapCap(wet)).toBeLessThan(12000);
  });
  it('ignores rows without a gap', () => expect(gapCap([row(null), row(0)])).toBe(1500));
});
