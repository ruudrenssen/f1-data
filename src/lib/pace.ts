import { median } from './stats';
import { isNeutralised } from './neutralised';
import type { Lap, LapRange, RaceFile, TeamRatio } from './types';

/** Laps slower than this × the driver's median (after the other filters) are dropped. */
export const DRIVER_OUTLIER = 1.07;

export function cleanLaps(laps: Lap[], pitLaps: number[], neutralised: LapRange[]): Lap[] {
  const pitAffected = new Set(pitLaps.flatMap((l) => [l, l + 1]));
  const restarts = new Set(neutralised.map((r) => r.to + 1));
  const kept = laps.filter(
    (l) => l.lap > 1 && !pitAffected.has(l.lap) && !restarts.has(l.lap) && !isNeutralised(l.lap, neutralised),
  );
  const m = median(kept.map((l) => l.ms));
  return m == null ? [] : kept.filter((l) => l.ms <= DRIVER_OUTLIER * m);
}

export function teamRatios(race: Pick<RaceFile, 'drivers' | 'laps' | 'pits' | 'neutralised'>): TeamRatio[] {
  const teams = new Map<number, { constructorRef: string; team: string; ms: number[] }>();
  const field: number[] = [];
  for (const d of race.drivers) {
    const pitLaps = race.pits.filter((p) => p.driverId === d.driverId).map((p) => p.lap);
    const ms = cleanLaps(race.laps[d.driverId] ?? [], pitLaps, race.neutralised).map((l) => l.ms);
    if (!teams.has(d.constructorId)) teams.set(d.constructorId, { constructorRef: d.constructorRef, team: d.team, ms: [] });
    teams.get(d.constructorId)!.ms.push(...ms);
    field.push(...ms);
  }
  const fieldMedian = median(field);
  return [...teams].map(([constructorId, t]) => {
    const m = median(t.ms);
    return { constructorId, constructorRef: t.constructorRef, team: t.team, ratio: m == null || fieldMedian == null ? null : m / fieldMedian };
  });
}
