import { wilson } from './stats';
import type { GridPeriod, SlotCounts } from './types';

export type Measure = 'win' | 'podium';
export type RankRow = { ref: string; name: string; races: number; k: number; n: number; pct: number; lo: number; hi: number; standout: 'above' | 'below' | null };
export type SlotPoint = { slot: number; k: number; n: number; pct: number; lo: number; hi: number };

const hits = (s: SlotCounts, m: Measure) => (m === 'win' ? s.wins : s.podiums);

/** Pooled share of races in the period where the pole sitter won (or made the podium). */
export function periodAverage(p: GridPeriod, m: Measure): number {
  const s = p.overall[0];
  return s.starts ? hits(s, m) / s.starts : 0;
}

/** One entry per slot, null where nobody started from it (drawn as a gap). */
export function slotSeries(slots: SlotCounts[], m: Measure): (SlotPoint | null)[] {
  return slots.map((s) => {
    if (s.starts === 0) return null;
    const k = hits(s, m);
    const [lo, hi] = wilson(k, s.starts);
    return { slot: s.slot, k, n: s.starts, pct: k / s.starts, lo, hi };
  });
}

export function slotPoints(slots: SlotCounts[], m: Measure): SlotPoint[] {
  return slotSeries(slots, m).filter((p): p is SlotPoint => p !== null);
}

/** Circuits by pole win (or podium) share, highest first, ties by name. */
export function rankCircuits(p: GridPeriod, m: Measure): RankRow[] {
  const avg = periodAverage(p, m);
  return p.circuits
    .flatMap((c) => {
      const pt = slotPoints(c.slots.slice(0, 1), m)[0];
      if (!pt) return [];
      const standout = pt.lo > avg ? 'above' : pt.hi < avg ? 'below' : null;
      return [{ ref: c.ref, name: c.name, races: c.races, k: pt.k, n: pt.n, pct: pt.pct, lo: pt.lo, hi: pt.hi, standout } as RankRow];
    })
    .sort((a, b) => b.pct - a.pct || a.name.localeCompare(b.name));
}
