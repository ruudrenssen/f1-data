import { MAX_OFF } from './circuitConstants';
import { REFERENCE_LAP_MS } from './progress';
import { median } from './stats';
import type { PeriodData, TeamRatio } from './types';

/** Weight of a race one race older than the next (newest race weight 1). */
export const FORM_DECAY = 0.75;
/** Share of the similar-circuit residual added to the forecast. */
export const NUDGE_WEIGHT = 0.15;
/** Only circuits more similar than this to the target count for the nudge. */
export const NUDGE_MIN_R = 0.1;
/** Smallest error pool; smaller pools are topped up with errors from before the era. */
export const MIN_POOL = 100;
/** Races a team needs this season before it gets a forecast. */
export const MIN_FORM_RACES = 3;

export type PastRace = { raceId: number; circuitId: number; ratios: Map<number, number> };
export type ErrorLog = { year: number; date: string; ms: number }[];

/** constructorId → ratio, without nulls and values more than MAX_OFF off the field. */
export function usableRatios(teams: Pick<TeamRatio, 'constructorId' | 'ratio'>[]): Map<number, number> {
  const m = new Map<number, number>();
  for (const t of teams) if (t.ratio != null && Math.abs(t.ratio - 1) <= MAX_OFF) m.set(t.constructorId, t.ratio);
  return m;
}

/** Oldest first; null with fewer than MIN_FORM_RACES values. */
export function weightedForm(values: number[]): number | null {
  if (values.length < MIN_FORM_RACES) return null;
  let sum = 0;
  let wsum = 0;
  values.forEach((v, i) => {
    const w = FORM_DECAY ** (values.length - 1 - i);
    sum += v * w;
    wsum += w;
  });
  return sum / wsum;
}

/**
 * NUDGE_WEIGHT × r-weighted mean of the team's residuals (ratio − its median so far) at earlier
 * circuits similar to the target. Races at the target circuit itself are skipped.
 */
export function circuitNudge(constructorId: number, past: PastRace[], targetCircuit: number, r: (a: number, b: number) => number | null): number {
  const own = past.filter((p) => p.ratios.has(constructorId));
  const level = median(own.map((p) => p.ratios.get(constructorId)!));
  if (level == null) return 0;
  let num = 0;
  let den = 0;
  for (const p of own) {
    if (p.circuitId === targetCircuit) continue;
    const rr = r(targetCircuit, p.circuitId);
    if (rr == null || rr <= NUDGE_MIN_R) continue;
    num += rr * (p.ratios.get(constructorId)! - level);
    den += rr;
  }
  return den ? (NUDGE_WEIGHT * num) / den : 0;
}

export function similarityLookup(period: Pick<PeriodData, 'circuits' | 'r'>): (a: number, b: number) => number | null {
  const idx = new Map(period.circuits.map((c, i) => [c.circuitId, i]));
  return (a, b) => {
    const i = idx.get(a);
    const j = idx.get(b);
    return i == null || j == null ? null : period.r[i][j];
  };
}

export function eraOf(year: number): string {
  return year < 2014 ? 'pre' : year < 2022 ? '2014' : year < 2026 ? '2022' : '2026';
}

export function toMs(ratio: number): number {
  return (ratio - 1) * REFERENCE_LAP_MS;
}

/** Errors (ms) from before `date` in the era of `year`, topped up with the latest earlier-era errors up to MIN_POOL. */
export function errorPool(log: ErrorLog, year: number, date: string): number[] {
  const era = eraOf(year);
  const before = log.filter((e) => e.date < date);
  const pool = before.filter((e) => eraOf(e.year) === era).map((e) => e.ms);
  if (pool.length >= MIN_POOL) return pool;
  const older = before.filter((e) => eraOf(e.year) !== era).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return [...pool, ...older.slice(Math.max(0, older.length - (MIN_POOL - pool.length))).map((e) => e.ms)];
}
