import { num, type Row } from './csv';
import { MIN_SHARED } from './circuitConstants';
import { shortName } from './circuitSimilarity';
import { headToHead, predictOrder, retirementRate } from './forecastOrder';
import { circuitNudge, errorPool, MIN_FORM_RACES, NUDGE_MIN_R, similarityLookup, toMs, usableRatios, weightedForm, type ErrorLog, type PastRace } from './forecastPace';
import { simulate } from './forecastSim';
import { isRetirement, type Tables } from './raceData';
import { quantile } from './stats';
import type { CircuitsFile, ForecastDriver, ForecastFile, ForecastIndex, ForecastRound, ForecastTeam, RaceFile, SeasonFile, TeamRatio } from './types';

const DAY = 86_400_000;
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

function groupBy(rows: Row[], key: string): Map<string, Row[]> {
  const m = new Map<string, Row[]>();
  for (const r of rows) (m.get(r[key]!) ?? m.set(r[key]!, []).get(r[key]!)!).push(r);
  return m;
}

type Meta = { raceId: number; year: number; round: number; circuitId: number; name: string; date: string };

export function buildForecastFiles(t: Tables, races: RaceFile[], seasons: SeasonFile[], circuits: CircuitsFile, fromYear = 2014): ForecastFile[] {
  const period = circuits.periods.find((p) => p.id === '2014')!;
  const r = similarityLookup(period);
  const circuitRows = new Map(t.circuits.map((c) => [num(c.circuitId)!, c]));
  const circuitName = (id: number) => period.circuits.find((c) => c.circuitId === id)?.name
    ?? shortName(circuitRows.get(id)?.circuitRef ?? '', circuitRows.get(id)?.location ?? '');
  const similarTo = (id: number) => {
    const i = period.circuits.findIndex((c) => c.circuitId === id);
    if (i < 0) return [];
    return period.circuits.map((c, j) => ({ name: c.name, r: period.r[i][j], n: period.n[i][j], j }))
      .filter((x) => x.j !== i && x.r != null && x.r > NUDGE_MIN_R && x.n >= MIN_SHARED)
      .sort((a, b) => b.r! - a.r!).slice(0, 3).map((x) => ({ name: x.name, r: x.r! }));
  };

  const meta: Meta[] = t.races.map((x) => ({ raceId: num(x.raceId)!, year: num(x.year)!, round: num(x.round)!, circuitId: num(x.circuitId)!, name: x.name!, date: x.date! }));
  const metaById = new Map(meta.map((m) => [m.raceId, m]));
  const raceFiles = new Map(races.map((x) => [x.race.raceId, x]));
  const teamRows = new Map<number, TeamRatio[]>(seasons.flatMap((s) => s.races.map((x) => [x.raceId, x.teams] as const)));
  const ratios = new Map([...teamRows].map(([id, teams]) => [id, usableRatios(teams)]));
  const results = groupBy(t.results, 'raceId');
  const standings = groupBy(t.driver_standings, 'raceId');
  const statusById = new Map(t.status.map((s) => [s.statusId!, s.status!]));
  const byDate = [...meta].sort((a, b) => a.date.localeCompare(b.date));

  const log: ErrorLog = [];
  const out: ForecastFile[] = [];
  for (const year of seasons.map((s) => s.year).sort((a, b) => a - b)) {
    const rounds: ForecastRound[] = [];
    const yearRaces = meta.filter((m) => m.year === year).sort((a, b) => a.round - b.round);
    for (const m of yearRaces) {
      const done = raceFiles.has(m.raceId);
      const past = yearRaces.filter((p) => raceFiles.has(p.raceId) && p.date < m.date).sort((a, b) => a.date.localeCompare(b.date));
      const round: ForecastRound = {
        raceId: m.raceId, round: m.round, name: m.name, date: m.date, circuitId: m.circuitId, circuit: circuitName(m.circuitId),
        done, basedOn: past.length, similar: similarTo(m.circuitId), teams: [], drivers: [],
      };
      if (past.length >= MIN_FORM_RACES) {
        const pastRaces: PastRace[] = past.map((p) => ({ raceId: p.raceId, circuitId: p.circuitId, ratios: ratios.get(p.raceId) ?? new Map() }));
        const pool = errorPool(log, year, m.date);
        const lo = quantile(pool, 0.1) ?? 0;
        const hi = quantile(pool, 0.9) ?? 0;
        const actual = done ? ratios.get(m.raceId) ?? new Map<number, number>() : new Map<number, number>();
        const info = new Map<number, TeamRatio>();
        for (const p of past) for (const tr of teamRows.get(p.raceId) ?? []) info.set(tr.constructorId, tr);
        // Only teams that entered the latest race used: a team that has left gets no forecast.
        const entered = new Set(raceFiles.get(past.at(-1)!.raceId)!.drivers.map((d) => d.constructorId));
        for (const [cid, tr] of info) {
          if (!entered.has(cid)) continue;
          const form = weightedForm(pastRaces.filter((p) => p.ratios.has(cid)).map((p) => p.ratios.get(cid)!));
          if (form == null) continue;
          const formMs = toMs(form);
          const nudgeMs = toMs(1 + circuitNudge(cid, pastRaces, m.circuitId, r));
          const a = actual.get(cid);
          round.teams.push({ constructorId: cid, constructorRef: tr.constructorRef, team: tr.team, formMs, nudgeMs,
            lowMs: formMs + nudgeMs + lo, highMs: formMs + nudgeMs + hi, actualMs: a == null ? null : toMs(a) });
        }
        round.teams.sort((a, b) => a.formMs + a.nudgeMs - (b.formMs + b.nudgeMs));
        for (const tm of round.teams) if (tm.actualMs != null) log.push({ year, date: m.date, ms: tm.actualMs - (tm.formMs + tm.nudgeMs) });
        if (year >= fromYear) round.drivers = forecastDrivers(m, past, round.teams, pool);
      }
      if (year >= fromYear) rounds.push(round);
    }
    if (year >= fromYear) out.push({ year, rounds, accuracy: accuracy(rounds) });
  }
  return out;

  function forecastDrivers(m: Meta, past: Meta[], teams: ForecastTeam[], pool: number[]): ForecastDriver[] {
    const last = raceFiles.get(past.at(-1)!.raceId)!;
    const seen = new Set<string>();
    const drivers = last.drivers.map((d) => { const dashed = seen.has(d.constructorRef); seen.add(d.constructorRef); return { ...d, dashed }; });
    const teamMs = new Map(teams.map((x) => [x.constructorId, x.formMs + x.nudgeMs]));
    const h2h = headToHead(past.flatMap((p) => results.get(String(p.raceId)) ?? []));
    const pos = new Map((standings.get(String(last.race.raceId)) ?? []).map((s) => [num(s.driverId)!, num(s.position)!]));
    const order = predictOrder(drivers, teamMs, h2h, pos);
    const from = new Date(Date.parse(m.date) - 365 * DAY).toISOString().slice(0, 10);
    const recent = byDate.filter((x) => x.date >= from && x.date < m.date).flatMap((x) => results.get(String(x.raceId)) ?? []);
    const chances = simulate(drivers, teamMs, pool, retirementRate(recent, statusById), m.raceId);
    const res = new Map((results.get(String(m.raceId)) ?? []).map((x) => [num(x.driverId)!, x]));
    const byId = new Map(drivers.map((d) => [d.driverId, d]));
    return order.map((id, i) => {
      const d = byId.get(id)!;
      const x = res.get(id);
      return {
        driverId: id, code: d.code, name: d.name, constructorId: d.constructorId, constructorRef: d.constructorRef, dashed: d.dashed,
        predicted: i + 1, actual: x ? num(x.positionOrder) : null, retired: x ? isRetirement(statusById.get(x.statusId!) ?? '') : false,
        chances: chances.get(id) ?? null,
      };
    });
  }
}

function accuracy(rounds: ForecastRound[]) {
  const scored = rounds.filter((x) => x.done && x.teams.length);
  const teams = scored.flatMap((x) => x.teams).filter((x) => x.actualMs != null);
  return {
    races: scored.length,
    teamErrorMs: mean(teams.map((x) => Math.abs(x.actualMs! - (x.formMs + x.nudgeMs)))),
    baselineErrorMs: mean(teams.map((x) => Math.abs(x.actualMs!))),
    winnersRight: scored.filter((x) => x.drivers[0]?.actual === 1).length,
  };
}

export function buildForecastIndex(files: ForecastFile[]): ForecastIndex {
  return { seasons: files.map((f) => f.year).sort((a, b) => a - b) };
}
