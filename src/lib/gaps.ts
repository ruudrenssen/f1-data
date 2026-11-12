import type { Lap } from './types';

export type GapPoint = { lap: number; gapMs: number; position: number };

/**
 * Cumulative race-time gap to the reference driver at the end of each lap (positive = behind).
 * Laps are matched by number; a line stops at the first lap that either driver lacks.
 */
export function cumulativeGaps(laps: Record<string, Lap[]>, refId: number): Record<string, GapPoint[]> {
  const ref = new Map((laps[refId] ?? []).map((l) => [l.lap, l.ms]));
  const out: Record<string, GapPoint[]> = {};
  for (const [id, ls] of Object.entries(laps)) {
    const pts: GapPoint[] = [];
    let gap = 0;
    for (let i = 0; i < ls.length; i++) {
      const l = ls[i];
      const r = ref.get(l.lap);
      if (l.lap !== i + 1 || r == null) break;
      gap += l.ms - r;
      pts.push({ lap: l.lap, gapMs: gap, position: l.position });
    }
    out[id] = pts;
  }
  return out;
}
