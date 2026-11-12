import { describe, it, expect } from 'vitest';
import { detectNeutralised, isNeutralised } from '../../src/lib/neutralised';
import { synthetic, lapsByDriver, raceId } from '../helpers';

describe('detectNeutralised', () => {
  it('finds a field-wide slow period', () => {
    const laps = synthetic(10, 10, 90000, (_d, l) => (l === 4 || l === 5 ? 120000 : undefined));
    expect(detectNeutralised(laps)).toEqual([{ from: 4, to: 5 }]);
  });
  it('ignores a slow lap 1', () => {
    expect(detectNeutralised(synthetic(10, 10, 90000, (_d, l) => (l === 1 ? 130000 : undefined)))).toEqual([]);
  });
  it('ignores one slow driver', () => {
    expect(detectNeutralised(synthetic(10, 10, 90000, (d, l) => (d === 1 && l === 6 ? 150000 : undefined)))).toEqual([]);
  });
  it('detects the 2021 Abu Dhabi VSC and safety car', () => {
    const ranges = detectNeutralised(lapsByDriver(raceId(2021, 'Abu Dhabi')));
    expect(ranges).toContainEqual({ from: 53, to: 56 });
    expect(isNeutralised(36, ranges)).toBe(true);
  });
});

describe('isNeutralised', () => {
  it('checks inclusive ranges', () => {
    expect(isNeutralised(4, [{ from: 4, to: 5 }])).toBe(true);
    expect(isNeutralised(6, [{ from: 4, to: 5 }])).toBe(false);
  });
});
