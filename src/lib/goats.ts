import { num, type Row } from './csv';
import { isRetirement, type Tables } from './raceData';
import type { GoatEntry, GoatsFile } from './types';

/** The CSVs hold a few HTML-escaped names ("Lotus-Pratt &amp; Whitney"). */
const decode = (s: string) => s.replace(/&amp;/g, '&');

/** Rows with these statuses never took the start. */
const NOT_STARTED = new Set(['Did not qualify', 'Did not prequalify', 'Withdrew']);
/** positionText W (withdrawn, e.g. failed on the formation lap) and F (failed to qualify, e.g. 107% rule) also mark non-starters. */
const NOT_STARTED_TEXT = new Set(['W', 'F']);
/** Started but not a DNF: classified finishes are handled by `isRetirement`, these are rulings. */
const NOT_DNF = new Set(['Disqualified', 'Excluded']);
/** From this season qualifying.csv is complete; before it, pole = started from P1. */
const QUALI_FROM = 2003;
const LIMIT = 25;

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

type Career = { starts: Set<string>; first: number; last: number; teams: Map<string, number> };

function career(m: Map<string, Career>, id: string, raceId: string, year: number, constructorId: string) {
  let c = m.get(id);
  if (!c) m.set(id, (c = { starts: new Set(), first: year, last: year, teams: new Map() }));
  c.starts.add(raceId);
  c.first = Math.min(c.first, year);
  c.last = Math.max(c.last, year);
  c.teams.set(constructorId, (c.teams.get(constructorId) ?? 0) + 1);
}

const favourite = (teams: Map<string, number>) => [...teams].sort((a, b) => b[1] - a[1] || Number(a[0]) - Number(b[0]))[0][0];

/** Winner per completed season from a standings table: the P1 row at the season's last round. */
function titles(standings: Row[], key: 'driverId' | 'constructorId', lastRace: Map<number, string>): Map<string, number> {
  const finals = new Set(lastRace.values());
  const out = new Map<string, number>();
  for (const r of standings) if (finals.has(r.raceId!) && r.position === '1') out.set(r[key]!, (out.get(r[key]!) ?? 0) + 1);
  return out;
}

export function buildGoatsFile(t: Tables): GoatsFile {
  const year = new Map(t.races.map((r) => [r.raceId!, num(r.year)!]));
  const status = new Map(t.status.map((s) => [s.statusId!, s.status!]));
  const drivers = new Map(t.drivers.map((d) => [d.driverId!, d]));
  const teams = new Map(t.constructors.map((c) => [c.constructorId!, c]));
  const withResults = new Set(t.results.map((r) => r.raceId!));

  // Completed seasons: every race on the calendar has results. Their last round settles the titles.
  const lastRace = new Map<number, string>();
  const incomplete = new Set<number>();
  const lastRound = new Map<number, number>();
  for (const r of t.races) {
    const y = num(r.year)!, round = num(r.round)!;
    if (!withResults.has(r.raceId!)) incomplete.add(y);
    if (round > (lastRound.get(y) ?? -1)) { lastRound.set(y, round); lastRace.set(y, r.raceId!); }
  }
  for (const y of incomplete) lastRace.delete(y);
  const lastCompleteSeason = Math.max(...lastRace.keys());

  // Per driver per race: started rows only, so shared drives and multiple cars count once.
  const driverCareers = new Map<string, Career>();
  const teamCareers = new Map<string, Career>();
  const perRace = new Map<string, { driverId: string; won: boolean; anyFinishOrOut: boolean }>();
  const poles = new Map<string, number>();
  const add = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
  for (const r of t.results) {
    const s = status.get(r.statusId!)!;
    // A pole sitter who then failed to start still took pole.
    if (year.get(r.raceId!)! < QUALI_FROM && r.grid === '1') add(poles, `${r.driverId}|${r.raceId}`);
    if (NOT_STARTED.has(s) || NOT_STARTED_TEXT.has(r.positionText!)) continue;
    const y = year.get(r.raceId!)!;
    career(driverCareers, r.driverId!, r.raceId!, y, r.constructorId!);
    career(teamCareers, r.constructorId!, r.raceId!, y, r.constructorId!);
    const k = `${r.driverId}|${r.raceId}`;
    const e = perRace.get(k) ?? { driverId: r.driverId!, won: false, anyFinishOrOut: false };
    if (r.positionOrder === '1') e.won = true;
    if (!isRetirement(s) || NOT_DNF.has(s)) e.anyFinishOrOut = true;
    perRace.set(k, e);
  }
  for (const q of t.qualifying) if (year.get(q.raceId!)! >= QUALI_FROM && q.position === '1') add(poles, `${q.driverId}|${q.raceId}`);

  const wins = new Map<string, number>(), dnfs = new Map<string, number>();
  for (const e of perRace.values()) { if (e.won) add(wins, e.driverId); if (!e.anyFinishOrOut) add(dnfs, e.driverId); }
  const poleCount = new Map<string, number>();
  for (const k of poles.keys()) add(poleCount, k.split('|')[0]);

  const driverEntry = (id: string, value: number) => {
    const d = drivers.get(id)!, c = driverCareers.get(id)!;
    return { ref: d.driverRef!, name: decode(`${d.forename} ${d.surname}`), constructorRef: teams.get(favourite(c.teams))!.constructorRef!,
      value, firstYear: c.first, lastYear: c.last, starts: c.starts.size };
  };
  const teamEntry = (id: string, value: number) => {
    const tm = teams.get(id)!, c = teamCareers.get(id)!;
    return { ref: tm.constructorRef!, name: decode(tm.name!), constructorRef: tm.constructorRef!, value, firstYear: c.first, lastYear: c.last, starts: c.starts.size };
  };
  const board = (m: Map<string, number>, entry: (id: string, v: number) => Omit<GoatEntry, 'rank'>): GoatEntry[] =>
    rankEntries([...m].map(([id, v]) => entry(id, v)));

  return {
    wins: board(wins, driverEntry),
    poles: board(poleCount, driverEntry),
    dnfs: board(dnfs, driverEntry),
    driverTitles: board(titles(t.driver_standings, 'driverId', lastRace), driverEntry),
    teamTitles: board(titles(t.constructor_standings, 'constructorId', lastRace), teamEntry),
    lastCompleteSeason,
  };
}
