import { describe, it, expect } from 'vitest';
import { availablePerRound, decidedRound } from '../../src/lib/decided';
import type { ChampEntry, ChampRound } from '../../src/lib/types';

const entry = (ref: string, points: (number | null)[], positions: (number | null)[]) =>
  ({ ref, label: ref.toUpperCase(), name: ref, constructorRef: ref, team: ref, dashed: false, points, positions }) as ChampEntry;
const mkRounds = (done: boolean[]): ChampRound[] => done.map((d, i) => ({ round: i + 1, raceId: i + 1, name: `R${i + 1}`, date: '', done: d }));
const no = (n: number) => Array<null>(n).fill(null);

describe('availablePerRound', () => {
  it('uses the season floor for unrun rounds', () =>
    expect(availablePerRound([26, 26, 25, null], no(4), [false, false, false, false])).toEqual([26, 26, 26, 26]));
  it('keeps a one-off bigger round (double points)', () =>
    expect(availablePerRound([25, 25, 50], no(3), [false, false, false])).toEqual([25, 25, 50]));
  it('raises a shortened race to the floor', () =>
    expect(availablePerRound([25, 12.5, 25], no(3), [false, false, false])).toEqual([25, 25, 25]));
  it('adds sprint points on sprint weekends, floor for unrun sprints', () =>
    expect(availablePerRound([25, 25, null], [8, null, null], [true, false, true])).toEqual([33, 25, 33]));
});

describe('decidedRound', () => {
  const done3 = mkRounds([true, true, true]);
  it('decides when the lead beats what is left', () =>
    expect(decidedRound([entry('a', [10, 20, 30], [1, 1, 1]), entry('b', [0, 0, 5], [2, 2, 2])], done3, [10, 10, 10])).toEqual({ round: 1, ref: 'a' }));
  it('does not decide on a lead equal to what is left', () =>
    expect(decidedRound([entry('a', [10, 20, 30], [1, 1, 1]), entry('b', [0, 10, 10], [2, 2, 2])], done3, [10, 10, 10])).toEqual({ round: 2, ref: 'a' }));
  it('marks the last round of a finished season tied on points', () =>
    expect(decidedRound([entry('b', [10, 20, 30], [2, 2, 2]), entry('a', [10, 20, 30], [1, 1, 1])], done3, [10, 10, 10])).toEqual({ round: 2, ref: 'a' }));
  it('measures the lead to P2, not to an excluded entry with more points', () =>
    expect(decidedRound([entry('a', [10, 20, 30], [1, 1, 1]), entry('x', [15, 25, 35], [3, 3, 3]), entry('b', [0, 0, 5], [2, 2, 2])], done3, [10, 10, 10])).toEqual({ round: 1, ref: 'a' }));
  it('is null while rounds remain and the lead is too small', () =>
    expect(decidedRound([entry('a', [10, 20, null], [1, 1, null]), entry('b', [5, 15, null], [2, 2, null])], mkRounds([true, true, false]), [10, 10, 10])).toBeNull());
});
