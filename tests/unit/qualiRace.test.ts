import { describe, it, expect } from 'vitest';
import { formatGained, formatGap, gapCap } from '../../src/charts/qualiRace';
import type { QualiRow } from '../../src/lib/types';

const row = (gapMs: number | null) => ({ gapMs }) as QualiRow;

describe('qualifying race chart helpers', () => {
  it('formats places gained', () => {
    expect(formatGained(3, 'Finished')).toBe('▲3');
    expect(formatGained(-1, 'Finished')).toBe('▼1');
    expect(formatGained(0, 'Finished')).toBe('0');
    expect(formatGained(null, 'Engine')).toBe('DNF');
    expect(formatGained(null, null)).toBe('—');
  });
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
