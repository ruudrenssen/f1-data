import type { Lap } from './types';

export type GapPoint = { lap: number; gapMs: number; position: number };

/**
 * Cumulative race-time gap to the reference driver at the end of each lap (positive = behind).
 * Laps are matched by number; a line stops at the first lap that either driver lacks.
 */
export function cumulativeGaps(laps: Record<string, Lap[]>, refId: number): Record<string, GapPoint[]> {
  // Keyed by lap number: some races (1988/1989 Brazil) store every lap row twice.
  const byLap = (ls: Lap[] = []) => new Map(ls.map((l) => [l.lap, l]));
  const ref = byLap(laps[refId]);
  const out: Record<string, GapPoint[]> = {};
  for (const [id, ls] of Object.entries(laps)) {
    const own = byLap(ls);
    const pts: GapPoint[] = [];
    let gap = 0;
    for (let lap = 1; own.has(lap) && ref.has(lap); lap++) {
      const l = own.get(lap)!;
      gap += l.ms - ref.get(lap)!.ms;
      pts.push({ lap, gapMs: gap, position: l.position });
    }
    out[id] = pts;
  }
  return out;
}
