import { describe, it, expect } from 'vitest';
import { formatChance, formatSeconds } from '../../src/lib/format';

describe('forecast formatting', () => {
  it('formatSeconds', () => { expect([-420, 60, 0, -4].map(formatSeconds)).toEqual(['−0.42 s', '+0.06 s', '0.00 s', '0.00 s']); });
  it('formatChance', () => { expect([0, 0.004, 0.31, 0.996, 1].map(formatChance)).toEqual(['<1%', '<1%', '31%', '>99%', '>99%']); });
});
