import type { RaceFile } from './types';

export type PositionPoint = { lap: number; position: number };

/**
 * Running position per lap for every driver who took the start. Lap 0 is the start rank:
 * grid slots in order, then pit lane starters (grid 0) in results order. Later laps use the lap data as is.
 */
export function positionSeries(race: Pick<RaceFile, 'drivers' | 'laps'>): { starters: number; series: Map<number, PositionPoint[]> } {
  const started = race.drivers.filter((d) => d.started);
  const onGrid = started.filter((d) => d.grid > 0).sort((a, b) => a.grid - b.grid);
  const pitLane = started.filter((d) => d.grid <= 0);
  const series = new Map<number, PositionPoint[]>();
  [...onGrid, ...pitLane].forEach((d, i) => {
    series.set(d.driverId, [{ lap: 0, position: i + 1 }, ...(race.laps[d.driverId] ?? []).map((l) => ({ lap: l.lap, position: l.position }))]);
  });
  return { starters: started.length, series };
}

/** Places gained since the start (lap 0) at `lap`; null when the driver has no position on that lap. */
export function placesGained(series: PositionPoint[], lap: number): number | null {
  const at = series.find((p) => p.lap === lap);
  return at && series.length ? series[0].position - at.position : null;
}

export function formatGain(n: number): string {
  return n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '±0';
}
