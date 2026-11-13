import { median } from './stats';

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
