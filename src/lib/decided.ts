import type { ChampDecided, ChampEntry, ChampRound } from './types';

/** The highest value seen in at least two rounds (one-offs like double points don't set the norm); else the highest seen; 0 when none. */
function floorOf(values: (number | null)[]): number {
  const seen = values.filter((v): v is number => v != null);
  const repeated = seen.filter((v, i) => seen.indexOf(v) !== i);
  return Math.max(0, ...(repeated.length ? repeated : seen));
}

/**
 * Most points one entry could take at each round: that round's own maximum, raised to the season's
 * normal maximum (so shortened races and unrun rounds count as full ones), plus sprint points on sprint weekends.
 */
export function availablePerRound(raceMax: (number | null)[], sprintMax: (number | null)[], isSprint: boolean[]): number[] {
  const raceFloor = floorOf(raceMax), sprintFloor = floorOf(sprintMax);
  return raceMax.map((r, i) => Math.max(r ?? 0, raceFloor) + (isSprint[i] ? Math.max(sprintMax[i] ?? 0, sprintFloor) : 0));
}

/**
 * First run round after which P1's lead is strictly bigger than the points still available (equal points go to countback).
 * A finished season still undecided by that rule is marked at its last round. Null while the title is open.
 */
export function decidedRound(entries: ChampEntry[], rounds: ChampRound[], available: number[]): ChampDecided | null {
  for (let k = 0; k < rounds.length; k++) {
    if (!rounds[k].done) continue;
    const leader = entries.find((e) => e.positions[k] === 1);
    if (!leader) continue;
    // Measured to P2, not to the most points elsewhere: an excluded team (McLaren 2007) keeps its points below P2.
    const p2 = entries.find((e) => e.positions[k] === 2);
    const second = p2 ? (p2.points[k] ?? 0) : Math.max(0, ...entries.filter((e) => e !== leader).map((e) => e.points[k] ?? 0));
    const left = available.slice(k + 1).reduce((a, b) => a + b, 0);
    if ((leader.points[k] ?? 0) - second > left) return { round: k, ref: leader.ref };
  }
  const last = rounds.length - 1;
  if (last >= 0 && rounds[last].done) {
    const leader = entries.find((e) => e.positions[last] === 1);
    if (leader) return { round: last, ref: leader.ref };
  }
  return null;
}
