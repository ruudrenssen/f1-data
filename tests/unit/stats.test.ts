import { describe, it, expect } from 'vitest';
import { median } from '../../src/lib/stats';

describe('median', () => {
  it('returns the middle value for an odd count', () => expect(median([3, 1, 2])).toBe(2));
  it('averages the two middle values for an even count', () => expect(median([1, 2, 3, 4])).toBe(2.5));
  it('returns null for an empty list', () => expect(median([])).toBeNull());
});
