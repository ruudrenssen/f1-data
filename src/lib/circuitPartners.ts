import type { PeriodData } from './types';

export type Partner = { index: number; r: number };

/** The `count` most alike (highest positive r) and most opposite (most negative r) circuits. */
export function rankPartners(p: PeriodData, index: number, count = 5): { similar: Partner[]; opposite: Partner[] } {
  const all = p.r[index]
    .map((r, i) => ({ index: i, r }))
    .filter((x): x is Partner => x.index !== index && x.r !== null && x.r !== 0);
  return {
    similar: all.filter((x) => x.r > 0).sort((a, b) => b.r - a.r).slice(0, count),
    opposite: all.filter((x) => x.r < 0).sort((a, b) => a.r - b.r).slice(0, count),
  };
}
