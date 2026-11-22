import { loadTable, num, type Row } from './csv';
import { detectNeutralised } from './neutralised';
import { teamRatios } from './pace';
import { racePits } from './pitStops';
import type { Driver, IndexFile, Lap, PitStop, RaceFile, Retirement, SeasonFile } from './types';

export type Tables = Record<'races' | 'results' | 'lap_times' | 'pit_stops' | 'stationary_stops' | 'drivers' | 'constructors' | 'status' | 'qualifying' | 'circuits' | 'driver_standings' | 'constructor_standings' | 'sprint_results', Row[]>;

export function loadTables(dir = 'csv'): Tables {
  const names = ['races', 'results', 'lap_times', 'pit_stops', 'stationary_stops', 'drivers', 'constructors', 'status', 'qualifying', 'circuits', 'driver_standings', 'constructor_standings', 'sprint_results'] as const;
  return Object.fromEntries(names.map((n) => [n, loadTable(n, dir)])) as Tables;
}

export function isRetirement(status: string): boolean {
  return status !== 'Finished' && !/^\+\d+ Laps?$/.test(status);
}

export function driverCode(code: string | null, surname: string, taken: Set<string>): string {
  if (code) return code;
  const base = surname.normalize('NFD').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'DRV';
  let c = base;
  for (let i = 2; taken.has(c); i++) c = `${base}${i}`;
  return c;
}

function groupBy(rows: Row[], key: string): Map<string, Row[]> {
  const m = new Map<string, Row[]>();
  for (const r of rows) {
    const k = r[key]!;
    if (!m.has(k)) m.set(k, []);
    m.get(k)!.push(r);
  }
  return m;
}

export function buildRaceFiles(t: Tables): RaceFile[] {
  const lapsByRace = groupBy(t.lap_times, 'raceId');
  const pitsByRace = groupBy(t.pit_stops, 'raceId');
  const stationaryByRace = groupBy(t.stationary_stops, 'raceId');
  const resultsByRace = groupBy(t.results, 'raceId');
  const drivers = new Map(t.drivers.map((d) => [d.driverId!, d]));
  const constructors = new Map(t.constructors.map((c) => [c.constructorId!, c]));
  const statuses = new Map(t.status.map((s) => [s.statusId!, s.status!]));

  const out: RaceFile[] = [];
  for (const race of t.races) {
    const lapRows = lapsByRace.get(race.raceId!);
    if (!lapRows?.length) continue;

    const laps: Record<string, Lap[]> = {};
    for (const r of lapRows) {
      (laps[r.driverId!] ??= []).push({ lap: num(r.lap)!, ms: num(r.milliseconds)!, position: num(r.position) ?? 0 });
    }
    for (const ls of Object.values(laps)) ls.sort((a, b) => a.lap - b.lap);

    const results = [...(resultsByRace.get(race.raceId!) ?? [])].sort((a, b) => num(a.positionOrder)! - num(b.positionOrder)!);
    // Reserve real codes first so a derived code never collides with one (e.g. Barbazza vs BAR).
    const taken = new Set(results.map((r) => drivers.get(r.driverId!)!.code).filter((c): c is string => !!c));
    const raceDrivers: Driver[] = [];
    const retirements: Retirement[] = [];
    for (const res of results) {
      const d = drivers.get(res.driverId!)!;
      const c = constructors.get(res.constructorId!)!;
      const code = driverCode(d.code, d.surname!, taken);
      taken.add(code);

      const driverId = num(res.driverId)!;
      const hasLaps = (laps[driverId]?.length ?? 0) > 0;
      raceDrivers.push({
        driverId, code, name: `${d.forename} ${d.surname}`, constructorId: num(res.constructorId)!,
        constructorRef: c.constructorRef!, team: c.name!, hasLaps,
        grid: num(res.grid) ?? 0, started: hasLaps || res.positionText === 'R',
      });
      const status = statuses.get(res.statusId!) ?? '';
      if (hasLaps && isRetirement(status)) retirements.push({ driverId, lap: num(res.laps) ?? laps[driverId].at(-1)!.lap, status });
      // Took the start but retired before completing lap 1: no lap rows.
      else if (!hasLaps && res.positionText === 'R') retirements.push({ driverId, lap: 0, status });
    }

    const pits: PitStop[] = (pitsByRace.get(race.raceId!) ?? []).map((p) => ({
      driverId: num(p.driverId)!, stop: num(p.stop)!, lap: num(p.lap)!, durationMs: num(p.milliseconds),
    }));

    const stationary = (stationaryByRace.get(race.raceId!) ?? []).map((s) => ({
      driverId: num(s.driverId)!, lap: num(s.lap)!, ms: num(s.milliseconds)!,
    }));

    out.push({
      race: { raceId: num(race.raceId)!, year: num(race.year)!, round: num(race.round)!, name: race.name!, date: race.date! },
      drivers: raceDrivers, laps, pits, stationary, retirements, neutralised: detectNeutralised(laps),
    });
  }
  return out;
}

export function buildSeasonFiles(races: RaceFile[]): SeasonFile[] {
  const byYear = new Map<number, RaceFile[]>();
  for (const r of races) {
    if (!byYear.has(r.race.year)) byYear.set(r.race.year, []);
    byYear.get(r.race.year)!.push(r);
  }
  return [...byYear].sort(([a], [b]) => a - b).map(([year, rs]) => ({
    year,
    races: [...rs].sort((a, b) => a.race.round - b.race.round).map((r) => ({ raceId: r.race.raceId, teams: teamRatios(r), pits: racePits(r) })),
  }));
}

export function buildIndex(races: RaceFile[]): IndexFile {
  const byYear = new Map<number, RaceFile['race'][]>();
  const stationary = new Set(races.filter((r) => r.stationary.length > 0).map((r) => r.race.raceId));
  for (const r of races) {
    if (!byYear.has(r.race.year)) byYear.set(r.race.year, []);
    byYear.get(r.race.year)!.push(r.race);
  }
  return {
    seasons: [...byYear].sort(([a], [b]) => a - b).map(([year, rs]) => ({
      year, races: [...rs].sort((a, b) => a.round - b.round),
    })).map((s) => ({ ...s, stationaryRaceIds: s.races.map((r) => r.raceId).filter((id) => stationary.has(id)) })),
  };
}
