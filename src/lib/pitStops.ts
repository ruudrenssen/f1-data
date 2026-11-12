import { median, quantile } from './stats';
import type { RacePits, RaceFile } from './types';

export type PitRow = { constructorId: number; constructorRef: string; team: string; ms: number; stops: number };
export type PitRows = { rows: PitRow[]; missing: string[] };

/** Box plot rule: stops above Q3 + 1.5 × IQR of the race (penalties served, wheel problems, red flags) are outliers. */
function fence(ms: number[]): number | null {
  const q1 = quantile(ms, 0.25);
  const q3 = quantile(ms, 0.75);
  return q1 == null || q3 == null ? null : q3 + 1.5 * (q3 - q1);
}

export function cleanStops(ms: number[]): number[] {
  const valid = ms.filter((x) => x > 0);
  const f = fence(valid);
  return f == null ? [] : valid.filter((x) => x <= f);
}

/** Per team: median of its clean stationary times in one race, plus the field median. */
export function racePits(race: Pick<RaceFile, 'drivers' | 'stationary'>): RacePits {
  const f = fence(race.stationary.map((s) => s.ms).filter((x) => x > 0));
  const byDriver = new Map(race.drivers.map((d) => [d.driverId, d]));
  const teams = new Map<number, { constructorRef: string; team: string; ms: number[] }>();
  for (const d of race.drivers) {
    if (!teams.has(d.constructorId)) teams.set(d.constructorId, { constructorRef: d.constructorRef, team: d.team, ms: [] });
  }
  const field: number[] = [];
  for (const s of race.stationary) {
    const d = byDriver.get(s.driverId);
    if (!d || f == null || s.ms <= 0 || s.ms > f) continue;
    teams.get(d.constructorId)!.ms.push(s.ms);
    field.push(s.ms);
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
