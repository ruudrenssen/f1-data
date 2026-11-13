import { median } from './stats';
import { num } from './csv';
import { teamRatios } from './pace';
import type { Tables } from './raceData';
import type { CircuitInfo, CircuitsFile, PeriodData, RaceFile } from './types';

/** Last season included in any period (2026 runs under new rules and is left out for now). */
export const LAST_SEASON = 2025;
/** A team value more than this far from the field (as a ratio) is dropped. */
export const MAX_OFF = 0.05;
/** Fewer shared team-seasons than this → no correlation. */
export const MIN_SHARED = 15;
/** A circuit needs this many races with lap data in a period. */
export const MIN_RACES = 3;
/** Network: draw a link at or above this r. */
export const LINK_R = 0.3;
/** Network: links with fewer shared team-seasons are drawn dashed. */
export const SOLID_N = 60;

export type TeamValue = { circuitId: number; year: number; constructorId: number; value: number };

export function pearson(x: number[], y: number[]): number | null {
  const n = x.length;
  if (n < 2 || y.length !== n) return null;
  const mx = x.reduce((a, b) => a + b, 0) / n;
  const my = y.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i] - mx, dy = y[i] - my;
    sxy += dx * dy; sxx += dx * dx; syy += dy * dy;
  }
  if (sxx < 1e-18 || syy < 1e-18) return null;
  return sxy / Math.sqrt(sxx * syy);
}

const key = (v: Pick<TeamValue, 'circuitId' | 'year' | 'constructorId'>) => `${v.circuitId}|${v.year}|${v.constructorId}`;

/**
 * Ratios → residuals: drop values off the field by more than MAX_OFF, average repeat races at a
 * circuit within a season, then subtract each team's median over that season.
 */
export function seasonResiduals(values: TeamValue[]): TeamValue[] {
  const groups = new Map<string, TeamValue[]>();
  for (const v of values) {
    if (v.value < 1 - MAX_OFF || v.value > 1 + MAX_OFF) continue;
    const k = key(v);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(v);
  }
  const means = [...groups.values()].map((g) => ({ ...g[0], value: g.reduce((a, b) => a + b.value, 0) / g.length }));
  const seasons = new Map<string, number[]>();
  for (const m of means) {
    const k = `${m.year}|${m.constructorId}`;
    if (!seasons.has(k)) seasons.set(k, []);
    seasons.get(k)!.push(m.value);
  }
  const level = new Map([...seasons].map(([k, xs]) => [k, median(xs)!]));
  return means.map((m) => ({ ...m, value: m.value - level.get(`${m.year}|${m.constructorId}`)! }));
}

/** Mean of race and qualifying residuals per (circuit, season, team); a lone value is kept. */
export function combine(race: TeamValue[], quali: TeamValue[]): TeamValue[] {
  const out = new Map<string, { v: TeamValue; sum: number; n: number }>();
  for (const v of [...race, ...quali]) {
    const k = key(v);
    const e = out.get(k);
    if (e) { e.sum += v.value; e.n++; } else out.set(k, { v, sum: v.value, n: 1 });
  }
  return [...out.values()].map(({ v, sum, n }) => ({ ...v, value: sum / n }));
}

export function similarity(values: TeamValue[], circuitIds: number[]): { r: (number | null)[][]; n: number[][] } {
  const by = new Map<number, Map<string, number>>(circuitIds.map((c) => [c, new Map()]));
  for (const v of values) by.get(v.circuitId)?.set(`${v.year}|${v.constructorId}`, v.value);
  const size = circuitIds.length;
  const r: (number | null)[][] = Array.from({ length: size }, () => Array(size).fill(null));
  const n: number[][] = Array.from({ length: size }, () => Array(size).fill(0));
  for (let i = 0; i < size; i++) {
    const a = by.get(circuitIds[i])!;
    n[i][i] = a.size;
    r[i][i] = 1;
    for (let j = i + 1; j < size; j++) {
      const b = by.get(circuitIds[j])!;
      const xs: number[] = [], ys: number[] = [];
      for (const [k, x] of a) {
        const y = b.get(k);
        if (y !== undefined) { xs.push(x); ys.push(y); }
      }
      n[i][j] = n[j][i] = xs.length;
      r[i][j] = r[j][i] = xs.length >= MIN_SHARED ? pearson(xs, ys) : null;
    }
  }
  return { r, n };
}

/** Leaf order of average-linkage clustering on distance 1 − r (null counts as 0). Deterministic. */
export function clusterOrder(r: (number | null)[][]): number[] {
  const d = (i: number, j: number) => 1 - (r[i][j] ?? 0);
  let clusters = r.map((_, i) => [i]);
  while (clusters.length > 1) {
    let best = { dist: Infinity, a: 0, b: 1 };
    for (let a = 0; a < clusters.length; a++) {
      for (let b = a + 1; b < clusters.length; b++) {
        let sum = 0;
        for (const i of clusters[a]) for (const j of clusters[b]) sum += d(i, j);
        const dist = sum / (clusters[a].length * clusters[b].length);
        if (dist < best.dist - 1e-12) best = { dist, a, b };
      }
    }
    const merged = [...clusters[best.a], ...clusters[best.b]];
    clusters = clusters.filter((_, k) => k !== best.a && k !== best.b);
    clusters.splice(best.a, 0, merged);
  }
  return clusters[0] ?? [];
}

export const PERIODS: { id: string; label: string; from: number; to: number }[] = [
  { id: '2014', label: '2014–2025', from: 2014, to: LAST_SEASON },
  { id: '2014-2021', label: 'Hybrid era, 2014–2021', from: 2014, to: 2021 },
  { id: '2022', label: 'Ground-effect era, 2022–2025', from: 2022, to: LAST_SEASON },
];
const FIRST_SEASON = Math.min(...PERIODS.map((p) => p.from));

/** "1:26.572" → 86572 ms; missing → null. */
export function parseQualiTime(s: string | null): number | null {
  const m = s?.match(/^(\d+):(\d+(?:\.\d+)?)$/);
  return m ? Math.round((Number(m[1]) * 60 + Number(m[2])) * 1000) : null;
}

const inRange = (year: number) => year >= FIRST_SEASON && year <= LAST_SEASON;

/** Per race: team's best qualifying lap / median of all teams' best laps. */
export function qualiValues(t: Tables): TeamValue[] {
  const races = new Map(t.races.map((r) => [r.raceId!, r]));
  const best = new Map<string, Map<number, number>>();
  for (const q of t.qualifying) {
    const race = races.get(q.raceId!);
    if (!race || !inRange(num(race.year)!)) continue;
    const times = [q.q1, q.q2, q.q3].map(parseQualiTime).filter((x): x is number => x !== null);
    if (!times.length) continue;
    const team = num(q.constructorId)!;
    if (!best.has(q.raceId!)) best.set(q.raceId!, new Map());
    const m = best.get(q.raceId!)!;
    m.set(team, Math.min(m.get(team) ?? Infinity, ...times));
  }
  const out: TeamValue[] = [];
  for (const [raceId, teams] of best) {
    const race = races.get(raceId)!;
    const field = median([...teams.values()])!;
    for (const [constructorId, ms] of teams) {
      out.push({ circuitId: num(race.circuitId)!, year: num(race.year)!, constructorId, value: ms / field });
    }
  }
  return out;
}

/** Race pace ratios from teamRatios; `circuitOf` maps raceId → circuitId. */
export function raceValues(races: RaceFile[], circuitOf: Map<number, number>): TeamValue[] {
  const out: TeamValue[] = [];
  for (const r of races) {
    if (!inRange(r.race.year)) continue;
    const circuitId = circuitOf.get(r.race.raceId)!;
    for (const t of teamRatios(r)) {
      if (t.ratio !== null) out.push({ circuitId, year: r.race.year, constructorId: t.constructorId, value: t.ratio });
    }
  }
  return out;
}

const SHORT_NAMES: Record<string, string> = {
  hungaroring: 'Hungary', marina_bay: 'Singapore', yas_marina: 'Abu Dhabi', red_bull_ring: 'Red Bull Ring',
  catalunya: 'Barcelona', bahrain: 'Bahrain', losail: 'Qatar', americas: 'Austin', rodriguez: 'Mexico City',
  interlagos: 'Interlagos', villeneuve: 'Montreal', ricard: 'Paul Ricard', sepang: 'Sepang', vegas: 'Las Vegas',
  monaco: 'Monaco', albert_park: 'Melbourne', jeddah: 'Jeddah', miami: 'Miami', shanghai: 'Shanghai', spa: 'Spa',
};

export function shortName(ref: string, location: string): string {
  return SHORT_NAMES[ref] ?? location;
}

export function buildCircuitsFile(t: Tables, races: RaceFile[]): CircuitsFile {
  const circuitOf = new Map(t.races.map((r) => [num(r.raceId)!, num(r.circuitId)!]));
  const info = new Map(t.circuits.map((c) => [num(c.circuitId)!, c]));
  const values = combine(seasonResiduals(raceValues(races, circuitOf)), seasonResiduals(qualiValues(t)));

  const periods = PERIODS.map((p): PeriodData => {
    const count = new Map<number, number>();
    for (const r of races) {
      if (r.race.year < p.from || r.race.year > p.to) continue;
      const c = circuitOf.get(r.race.raceId)!;
      count.set(c, (count.get(c) ?? 0) + 1);
    }
    const circuits: CircuitInfo[] = [...count].filter(([, n]) => n >= MIN_RACES).map(([circuitId, n]) => {
      const c = info.get(circuitId)!;
      return { circuitId, ref: c.circuitRef!, name: shortName(c.circuitRef!, c.location!), races: n };
    }).sort((a, b) => a.name.localeCompare(b.name));
    const { r, n } = similarity(values.filter((v) => v.year >= p.from && v.year <= p.to), circuits.map((c) => c.circuitId));
    return {
      ...p, circuits, order: clusterOrder(r), n,
      r: r.map((row) => row.map((x) => (x === null ? null : Math.round(x * 1000) / 1000))),
    };
  });
  return { periods };
}
