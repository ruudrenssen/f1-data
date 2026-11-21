import { num, type Row } from './csv';
import { driverCode, type Tables } from './raceData';
import { availablePerRound, decidedRound } from './decided';
import type { ChampEntry, ChampionshipFile, ChampionshipIndex, ChampRound } from './types';

/** The CSVs hold a few HTML-escaped names ("Lotus-Pratt &amp; Whitney"). */
const decode = (s: string) => s.replace(/&amp;/g, '&');

type Meta = Omit<ChampEntry, 'points' | 'positions' | 'dashed'>;

/** Running totals per round from a standings table; entries sorted by position at the last run round. */
function entries(rounds: ChampRound[], rows: Row[], key: 'driverId' | 'constructorId', meta: (id: string) => Meta): ChampEntry[] {
  const roundIdx = new Map(rounds.map((r, i) => [String(r.raceId), i]));
  const byId = new Map<string, { points: (number | null)[]; positions: (number | null)[] }>();
  for (const row of rows) {
    const i = roundIdx.get(row.raceId!);
    if (i == null) continue;
    let e = byId.get(row[key]!);
    if (!e) byId.set(row[key]!, (e = { points: rounds.map(() => null), positions: rounds.map(() => null) }));
    e.points[i] = num(row.points);
    e.positions[i] = num(row.position);
  }
  const out = [...byId].map(([id, e]) => {
    // Run rounds before the first standings row count as 0 points.
    const points = e.points.map((p, i) => (rounds[i].done ? (p ?? (e.points.slice(0, i).some((v) => v != null) ? null : 0)) : null));
    // A gap after the first row (rare) carries the previous total forward.
    for (let i = 1; i < points.length; i++) if (rounds[i].done && points[i] == null) points[i] = points[i - 1];
    return { ...meta(id), dashed: false, points, positions: e.positions };
  });
  const last = rounds.findLastIndex((r) => r.done);
  const pos = (e: ChampEntry) => e.positions[last] ?? Infinity;
  return out.sort((a, b) => pos(a) - pos(b) || (b.points[last] ?? 0) - (a.points[last] ?? 0));
}

/** Title-decided markers start here: before 1991 only best results counted, so "still catchable" isn't reliable. */
const DECIDED_FROM = 1991;

/** Per round, the most points one driver (or team, summed) scored in these result rows; null where the round has none. */
function maxPerRound(rounds: ChampRound[], rows: Row[], key: 'driverId' | 'constructorId'): (number | null)[] {
  const byRace = new Map<string, Map<string, number>>();
  for (const r of rows) {
    const m = byRace.get(r.raceId!) ?? byRace.set(r.raceId!, new Map()).get(r.raceId!)!;
    m.set(r[key]!, (m.get(r[key]!) ?? 0) + (num(r.points) ?? 0));
  }
  return rounds.map((r) => { const m = byRace.get(String(r.raceId)); return m ? Math.max(...m.values()) : null; });
}

function markSecondDrivers(drivers: ChampEntry[]): ChampEntry[] {
  const seen = new Set<string>();
  for (const d of drivers) { d.dashed = seen.has(d.constructorRef); seen.add(d.constructorRef); }
  return drivers;
}

export function buildChampionshipFiles(t: Tables): ChampionshipFile[] {
  const drivers = new Map(t.drivers.map((d) => [d.driverId!, d]));
  const constructors = new Map(t.constructors.map((c) => [c.constructorId!, c]));
  const doneRaces = new Set(t.driver_standings.map((r) => r.raceId!));
  const raceYear = new Map(t.races.map((r) => [r.raceId!, r.year!]));
  const group = (rows: Row[]) => {
    const m = new Map<string, Row[]>();
    for (const r of rows) { const y = raceYear.get(r.raceId!); if (y) (m.get(y) ?? m.set(y, []).get(y)!).push(r); }
    return m;
  };
  const ds = group(t.driver_standings), cs = group(t.constructor_standings), res = group(t.results), spr = group(t.sprint_results);
  const hasSprintDate = new Set(t.races.filter((r) => r.sprint_date != null).map((r) => r.raceId!));
  const years = [...new Set(t.races.map((r) => r.year!))].filter((y) => ds.has(y)).sort();

  return years.map((y) => {
    const rounds: ChampRound[] = t.races.filter((r) => r.year === y)
      .map((r) => ({ round: num(r.round)!, raceId: num(r.raceId)!, name: r.name!, date: r.date!, done: doneRaces.has(r.raceId!) }))
      .sort((a, b) => a.round - b.round);
    const roundOf = new Map(rounds.map((r) => [String(r.raceId), r.round]));
    // Team at the driver's latest race of the season.
    const teamOf = new Map<string, { round: number; constructorId: string }>();
    for (const r of res.get(y) ?? []) {
      const round = roundOf.get(r.raceId!)!;
      const cur = teamOf.get(r.driverId!);
      if (!cur || round >= cur.round) teamOf.set(r.driverId!, { round, constructorId: r.constructorId! });
    }
    const taken = new Set<string>();
    const driverEntries = markSecondDrivers(entries(rounds, ds.get(y)!, 'driverId', (id) => {
      const d = drivers.get(id)!;
      const c = constructors.get(teamOf.get(id)?.constructorId ?? '');
      const label = driverCode(d.code, d.surname!, taken);
      taken.add(label);
      return { ref: d.driverRef!, label, name: `${d.forename} ${d.surname}`, constructorRef: c?.constructorRef ?? d.driverRef!, team: decode(c?.name ?? '') };
    }));
    const consRows = cs.get(y);
    const consEntries = consRows ? entries(rounds, consRows, 'constructorId', (id) => {
      const c = constructors.get(id)!;
      const name = decode(c.name!);
      return { ref: c.constructorRef!, label: name, name, constructorRef: c.constructorRef!, team: name };
    }) : null;
    let decided: ChampionshipFile['decided'] = { drivers: null, constructors: null };
    if (num(y)! >= DECIDED_FROM) {
      const sprintRows = spr.get(y) ?? [];
      const isSprint = rounds.map((r) => sprintRows.some((s) => s.raceId === String(r.raceId)) || hasSprintDate.has(String(r.raceId)));
      const avail = (key: 'driverId' | 'constructorId') =>
        availablePerRound(maxPerRound(rounds, res.get(y) ?? [], key), maxPerRound(rounds, sprintRows, key), isSprint);
      decided = {
        drivers: decidedRound(driverEntries, rounds, avail('driverId')),
        constructors: consEntries ? decidedRound(consEntries, rounds, avail('constructorId')) : null,
      };
    }
    return { year: num(y)!, rounds, drivers: driverEntries, constructors: consEntries, decided };
  });
}

export function buildChampionshipIndex(files: ChampionshipFile[]): ChampionshipIndex {
  return { seasons: files.map((f) => ({ year: f.year, hasConstructors: f.constructors != null })) };
}
