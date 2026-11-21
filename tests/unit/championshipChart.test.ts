import { describe, it, expect } from 'vitest';
import { endLabel, maxPoints, shortRaceName, spreadLabels } from '../../src/charts/championship';
import type { ChampEntry } from '../../src/lib/types';

const e = (points: (number | null)[]) => ({ ref: 'x', label: 'X', name: 'X', constructorRef: 'x', team: 'X', dashed: false, points, positions: points.map(() => null) }) as ChampEntry;

describe('championship chart helpers', () => {
  it('labels a line end with points and position', () => expect(endLabel({ ...e([0, 25, 43]), positions: [null, 1, 2] }, 2)).toBe('X 43 · P2'));
  it('leaves out a missing position', () => expect(endLabel(e([0, 25]), 1)).toBe('X 25'));
  it('shortens race names', () => { expect(shortRaceName('Abu Dhabi Grand Prix')).toBe('Abu Dhabi'); expect(shortRaceName('Indianapolis 500')).toBe('Indianapolis 500'); });
  it('shortens long names to fit under the axis', () => expect(shortRaceName('Bahrain Grand Prix in Malaysia')).toBe('Bahrain GP in Malaysia'));
  it('takes the max over visible entries only', () => expect(maxPoints([e([0, 10, null]), e([0, 4, null])])).toBe(10));
  it('is 0 for no entries', () => expect(maxPoints([])).toBe(0));
  it('pushes equal labels apart', () => {
    const out = [...spreadLabels([100, 100, 100], 12)].sort((a, b) => a - b);
    expect(Math.min(...out.slice(1).map((v, i) => v - out[i]))).toBeGreaterThanOrEqual(12);
  });
  it('leaves labels that are far enough apart alone', () => expect(spreadLabels([10, 50], 12)).toEqual([10, 50]));
  it('keeps labels above max', () => { const out = spreadLabels([100, 100, 100], 12, 100); expect(Math.max(...out)).toBe(100); expect([...out].sort((a, b) => a - b)).toEqual([76, 88, 100]); });
  it('keeps the original order', () => { const out = spreadLabels([50, 10, 50], 12); expect(out[1]).toBeLessThan(out[0]); expect(out[1]).toBeLessThan(out[2]); });
});
