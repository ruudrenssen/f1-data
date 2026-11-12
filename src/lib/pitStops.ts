import { median } from './stats';
import type { PitStop, RacePits, RaceFile } from './types';

/** Stops outside these multiples of the race median (red flags, penalties, repairs) are dropped. */
export const PIT_LOW = 0.8;
export const PIT_HIGH = 1.3;
/** Stops longer than this were held in the pit lane (red flag) and are dropped before the median is taken. */
export const PIT_MAX_MS = 60_000;

export type PitRow = { constructorId: number; constructorRef: string; team: string; ms: number; stops: number };
export type PitRows = { rows: PitRow[]; missing: string[] };

const within = (m: number | null) => (x: number) => m != null && x <= PIT_MAX_MS && x >= PIT_LOW * m && x <= PIT_HIGH * m;
const plausible = (ms: number[]) => median(ms.filter((x) => x <= PIT_MAX_MS));

export function cleanStops(ms: number[]): number[] {
  return ms.filter(within(plausible(ms)));
}

/** Per team: median of its clean pit lane times in one race, plus the field median. */
export function racePits(race: Pick<RaceFile, 'drivers' | 'pits'>): RacePits {
  const durations = (ps: PitStop[]) => ps.map((p) => p.durationMs).filter((x): x is number => x != null);
  const ok = within(plausible(durations(race.pits)));
  const byDriver = new Map(race.drivers.map((d) => [d.driverId, d]));
  const teams = new Map<number, { constructorRef: string; team: string; ms: number[] }>();
  for (const d of race.drivers) {
    if (!teams.has(d.constructorId)) teams.set(d.constructorId, { constructorRef: d.constructorRef, team: d.team, ms: [] });
  }
  const field: number[] = [];
  for (const p of race.pits) {
    const d = byDriver.get(p.driverId);
    if (!d || p.durationMs == null || !ok(p.durationMs)) continue;
    teams.get(d.constructorId)!.ms.push(p.durationMs);
    field.push(p.durationMs);
  }
  return {
    fieldMs: median(field),
    teams: [...teams].map(([constructorId, t]) => ({ constructorId, constructorRef: t.constructorRef, team: t.team, medianMs: median(t.ms), stops: t.ms.length })),
  };
}

const sortRows = (rows: PitRow[]) => rows.sort((a, b) => a.ms - b.ms || a.team.localeCompare(b.team));

/** One race: fastest team first; teams without a clean stop go in `missing`. */
export function pitRows(race: RacePits): PitRows {
  const rows: PitRow[] = [];
  const missing: string[] = [];
  for (const t of race.teams) {
    if (t.medianMs == null) missing.push(t.team);
    else rows.push({ constructorId: t.constructorId, constructorRef: t.constructorRef, team: t.team, ms: t.medianMs, stops: t.stops });
  }
  return { rows: sortRows(rows), missing };
}

/**
 * A season, normalised per race so pit lane length doesn't count: the average field median × the team's
 * average ratio (team median ÷ field median) over the races it has a clean stop in.
 */
export function seasonPitRows(races: RacePits[]): PitRows {
  const withData = races.filter((r) => r.fieldMs != null);
  const avgField = withData.reduce((s, r) => s + r.fieldMs!, 0) / (withData.length || 1);
  const acc = new Map<number, { constructorRef: string; team: string; ratios: number[]; stops: number }>();
  const names = new Map<number, string>();
  for (const r of races) {
    for (const t of r.teams) {
      names.set(t.constructorId, t.team);
      if (r.fieldMs == null || t.medianMs == null) continue;
      const a = acc.get(t.constructorId) ?? { constructorRef: t.constructorRef, team: t.team, ratios: [], stops: 0 };
      a.ratios.push(t.medianMs / r.fieldMs);
      a.stops += t.stops;
      acc.set(t.constructorId, a);
    }
  }
  const rows = [...acc].map(([constructorId, a]) => ({
    constructorId, constructorRef: a.constructorRef, team: a.team, stops: a.stops,
    ms: avgField * (a.ratios.reduce((s, x) => s + x, 0) / a.ratios.length),
  }));
  const missing = [...names].filter(([id]) => !acc.has(id)).map(([, n]) => n);
  return { rows: sortRows(rows), missing };
}
