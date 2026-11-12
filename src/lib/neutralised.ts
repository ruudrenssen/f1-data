import { median } from './stats';
import type { Lap, LapRange } from './types';

/** A lap is neutralised (SC / VSC / red flag) when the field median exceeds this × the race baseline. */
export const NEUTRALISED_THRESHOLD = 1.15;

export function detectNeutralised(lapsByDriver: Record<string, Lap[]>): LapRange[] {
  const byLap = new Map<number, number[]>();
  for (const laps of Object.values(lapsByDriver)) {
    for (const l of laps) {
      if (!byLap.has(l.lap)) byLap.set(l.lap, []);
      byLap.get(l.lap)!.push(l.ms);
    }
  }
  const lapMedians = new Map([...byLap].map(([lap, ms]) => [lap, median(ms)!]));
  const baseline = median([...lapMedians.values()]);
  if (baseline == null) return [];

  const flagged = [...lapMedians]
    .filter(([lap, m]) => lap > 1 && m > NEUTRALISED_THRESHOLD * baseline)
    .map(([lap]) => lap)
    .sort((a, b) => a - b);

  const ranges: LapRange[] = [];
  for (const lap of flagged) {
    const last = ranges.at(-1);
    if (last && lap === last.to + 1) last.to = lap;
    else ranges.push({ from: lap, to: lap });
  }
  return ranges;
}

export function isNeutralised(lap: number, ranges: LapRange[]): boolean {
  return ranges.some((r) => lap >= r.from && lap <= r.to);
}
