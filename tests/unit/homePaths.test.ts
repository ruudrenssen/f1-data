import { describe, expect, it } from 'vitest';
import { linePath, scaleY } from '../../src/lib/homePaths';

describe('linePath', () => {
  it('maps yMax to the top and yMin to the bottom', () => {
    expect(linePath([0, 10], { w: 100, h: 50 }, 0, 10)).toBe('M0 50L100 0');
  });
  it('inverts', () => {
    expect(linePath([0, 10], { w: 100, h: 50 }, 0, 10, { invert: true })).toBe('M0 0L100 50');
  });
  it('prepends a start point and honours padding', () => {
    expect(linePath([5], { w: 100, h: 50, pad: 10 }, 0, 10, { startAt: 0 })).toBe('M0 40L100 25');
  });
  it('returns an empty path for no values', () => {
    expect(linePath([], { w: 100, h: 50 }, 0, 10)).toBe('');
  });
});

describe('scaleY', () => {
  it('scales within the padded box', () => {
    expect(scaleY(5, { w: 10, h: 120, pad: 10 }, 0, 10)).toBe(60);
    expect(scaleY(0, { w: 10, h: 120, pad: 10 }, 0, 10, true)).toBe(10);
  });
});
