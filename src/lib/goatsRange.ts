import type { GoatBoards, GoatEntry, GoatsFile } from './types';

const LIMIT = 25;
/** The win percentage board leaves out drivers with fewer starts in the range. */
export const MIN_STARTS = 10;

/** Competition ranking (1, 2, 2, 4), ties ordered by name; drops zeros; keeps everyone tied with the last place. */
export function rankEntries<T extends { value: number; name: string }>(rows: T[], limit = LIMIT): (T & { rank: number })[] {
  const sorted = rows.filter((r) => r.value > 0).sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
  const out: (T & { rank: number })[] = [];
  for (const [i, r] of sorted.entries()) {
    const rank = i > 0 && sorted[i - 1].value === r.value ? out[i - 1].rank : i + 1;
    if (rank > limit) break;
    out.push({ ...r, rank });
  }
  return out;
}

type Tally = { value: number[]; first: number; last: number; starts: number; teams: Map<number, number> };

function tally(m: Map<number, Tally>, id: number, year: number, n: number): Tally {
  let t = m.get(id);
  if (!t) m.set(id, (t = { value: Array(n).fill(0), first: year, last: year, starts: 0, teams: new Map() }));
  t.first = Math.min(t.first, year);
  t.last = Math.max(t.last, year);
  return t;
}

/** Sums the per-season counts of seasons from..to (inclusive) and ranks each board. */
export function aggregateGoats(file: GoatsFile, from: number, to: number): GoatBoards {
  const drivers = new Map<number, Tally>(), teams = new Map<number, Tally>();
  for (const s of file.seasons) {
    if (s.year < from || s.year > to) continue;
    for (const [id, starts, wins, poles, dnfs, title, teamStarts] of s.drivers) {
      const t = tally(drivers, id, s.year, 4);
      t.value[0] += wins; t.value[1] += poles; t.value[2] += dnfs; t.value[3] += title; t.starts += starts;
      for (const [team, n] of teamStarts) t.teams.set(team, (t.teams.get(team) ?? 0) + n);
    }
    for (const [id, races, title] of s.teams) {
      const t = tally(teams, id, s.year, 1);
      t.value[0] += title; t.starts += races;
    }
  }
  const favourite = (m: Map<number, number>) => [...m].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0];
  const driverEntry = (id: number, t: Tally, value: number) => {
    const fav = favourite(t.teams);
    return { ref: file.drivers[id].ref, name: file.drivers[id].name, constructorRef: fav == null ? file.drivers[id].ref : file.teams[fav].ref,
      value, firstYear: t.first, lastYear: t.last, starts: t.starts };
  };
  const driverBoard = (k: number): GoatEntry[] => rankEntries([...drivers].map(([id, t]) => driverEntry(id, t, t.value[k])));
  const winPct = rankEntries([...drivers].filter(([, t]) => t.starts >= MIN_STARTS)
    .map(([id, t]) => ({ ...driverEntry(id, t, Math.round((1000 * t.value[0]) / t.starts) / 10), wins: t.value[0] })));
  return {
    wins: driverBoard(0), winPct, poles: driverBoard(1), dnfs: driverBoard(2), driverTitles: driverBoard(3),
    teamTitles: rankEntries([...teams].map(([id, t]) => ({ ref: file.teams[id].ref, name: file.teams[id].name, constructorRef: file.teams[id].ref,
      value: t.value[0], firstYear: t.first, lastYear: t.last, starts: t.starts }))),
  };
}

/** `from`/`to` URL params clamped to the data's seasons, with to >= from. */
export function parseGoatsRange(params: URLSearchParams, file: GoatsFile): { from: number; to: number } {
  const year = (k: string, fallback: number) => {
    const v = params.get(k);
    const n = v != null && /^\d+$/.test(v) ? Number(v) : fallback;
    return Math.min(file.lastYear, Math.max(file.firstYear, n));
  };
  const from = year('from', file.firstYear);
  return { from, to: Math.max(from, year('to', file.lastYear)) };
}
