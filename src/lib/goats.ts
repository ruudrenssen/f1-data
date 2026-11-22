import { num, type Row } from './csv';
import { isRetirement, type Tables } from './raceData';
import type { GoatsDriverSeason, GoatsFile, GoatsTeamSeason } from './types';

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

/** Winner per completed season from a standings table: the P1 row at the season's last round. */
function titles(standings: Row[], key: 'driverId' | 'constructorId', lastRace: Map<number, string>, year: Map<string, number>): Set<string> {
  const finals = new Set(lastRace.values());
  const out = new Set<string>();
  for (const r of standings) if (finals.has(r.raceId!) && r.position === '1') out.add(`${r[key]}|${year.get(r.raceId!)}`);
  return out;
}

/** Per-season counts for every driver and team; the page sums the seasons of the chosen range. */
export function buildGoatsFile(t: Tables): GoatsFile {
  const year = new Map(t.races.map((r) => [r.raceId!, num(r.year)!]));
  const status = new Map(t.status.map((s) => [s.statusId!, s.status!]));
  const driverRows = new Map(t.drivers.map((d) => [d.driverId!, d]));
  const teamRows = new Map(t.constructors.map((c) => [c.constructorId!, c]));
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
  const allYears = [...lastRace.keys()].sort((a, b) => a - b);
  for (const y of incomplete) lastRace.delete(y);
  const lastCompleteSeason = Math.max(...lastRace.keys());

  // Per driver per race: started rows only, so shared drives and multiple cars count once.
  type PerRace = { driverId: string; year: number; won: boolean; finishedOrOut: boolean; teams: Set<string> };
  const perRace = new Map<string, PerRace>();
  const teamRaces = new Map<string, Set<string>>(); // `${constructorId}|${year}` -> raceIds
  const poles = new Set<string>(); // `${driverId}|${raceId}`
  for (const r of t.results) {
    const s = status.get(r.statusId!)!;
    const y = year.get(r.raceId!)!;
    // A pole sitter who then failed to start still took pole.
    if (y < QUALI_FROM && r.grid === '1') poles.add(`${r.driverId}|${r.raceId}`);
    if (NOT_STARTED.has(s) || NOT_STARTED_TEXT.has(r.positionText!)) continue;
    const k = `${r.driverId}|${r.raceId}`;
    const e = perRace.get(k) ?? { driverId: r.driverId!, year: y, won: false, finishedOrOut: false, teams: new Set<string>() };
    if (r.positionOrder === '1') e.won = true;
    if (!isRetirement(s) || NOT_DNF.has(s)) e.finishedOrOut = true;
    e.teams.add(r.constructorId!);
    perRace.set(k, e);
    const tk = `${r.constructorId}|${y}`;
    if (!teamRaces.has(tk)) teamRaces.set(tk, new Set());
    teamRaces.get(tk)!.add(r.raceId!);
  }
  for (const q of t.qualifying) if (year.get(q.raceId!)! >= QUALI_FROM && q.position === '1') poles.add(`${q.driverId}|${q.raceId}`);

  const driverIdx = new Map<string, number>(), teamIdx = new Map<string, number>();
  const drivers: GoatsFile['drivers'] = [], teams: GoatsFile['teams'] = [];
  const di = (id: string) => {
    if (!driverIdx.has(id)) { const d = driverRows.get(id)!; driverIdx.set(id, drivers.length); drivers.push({ ref: d.driverRef!, name: decode(`${d.forename} ${d.surname}`) }); }
    return driverIdx.get(id)!;
  };
  const ti = (id: string) => {
    if (!teamIdx.has(id)) { const c = teamRows.get(id)!; teamIdx.set(id, teams.length); teams.push({ ref: c.constructorRef!, name: decode(c.name!) }); }
    return teamIdx.get(id)!;
  };

  type Acc = { starts: number; wins: number; poles: number; dnfs: number; title: 0 | 1; teams: Map<number, number> };
  const seasons = new Map<number, Map<number, Acc>>(allYears.map((y) => [y, new Map()]));
  const acc = (y: number, driverId: string) => {
    const m = seasons.get(y)!, i = di(driverId);
    if (!m.has(i)) m.set(i, { starts: 0, wins: 0, poles: 0, dnfs: 0, title: 0, teams: new Map() });
    return m.get(i)!;
  };
  for (const e of perRace.values()) {
    const a = acc(e.year, e.driverId);
    a.starts++;
    if (e.won) a.wins++;
    if (!e.finishedOrOut) a.dnfs++;
    // A driver in two cars of one team in one race is one start for that team.
    for (const c of e.teams) { const i = ti(c); a.teams.set(i, (a.teams.get(i) ?? 0) + 1); }
  }
  for (const k of poles) { const [d, raceId] = k.split('|'); acc(year.get(raceId)!, d).poles++; }
  for (const k of titles(t.driver_standings, 'driverId', lastRace, year)) { const [d, y] = k.split('|'); acc(Number(y), d).title = 1; }
  const teamTitles = titles(t.constructor_standings, 'constructorId', lastRace, year);

  return {
    firstYear: allYears[0], lastYear: allYears.at(-1)!, lastCompleteSeason, drivers, teams,
    seasons: allYears.map((y) => {
      const ds: GoatsDriverSeason[] = [...seasons.get(y)!].map(([i, a]) => [i, a.starts, a.wins, a.poles, a.dnfs, a.title, [...a.teams]]);
      const ts: GoatsTeamSeason[] = [...teamRaces].filter(([k]) => k.endsWith(`|${y}`))
        .map(([k, races]) => { const c = k.split('|')[0]; return [ti(c), races.size, teamTitles.has(`${c}|${y}`) ? 1 : 0]; });
      return { year: y, drivers: ds, teams: ts };
    }),
  };
}
