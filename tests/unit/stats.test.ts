import { describe, it, expect } from 'vitest';
import { median, quantile } from '../../src/lib/stats';

describe('median', () => {
  it('returns the middle value for an odd count', () => expect(median([3, 1, 2])).toBe(2));
  it('averages the two middle values for an even count', () => expect(median([1, 2, 3, 4])).toBe(2.5));
  it('returns null for an empty list', () => expect(median([])).toBeNull());
});

describe('quantile', () => {
  it('interpolates between values like d3 and spreadsheets', () => {
    expect(quantile([1, 2, 3, 4, 5], 0.25)).toBe(2);
    expect(quantile([1, 2, 3, 4], 0.75)).toBe(3.25);
  });
  it('returns null for an empty list', () => expect(quantile([], 0.5)).toBeNull());
});
