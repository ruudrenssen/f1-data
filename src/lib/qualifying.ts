import { num, type Row } from './csv';
import { parseQualiTime } from './format';
import { driverCode, type Tables } from './raceData';
import type { QualiRace, QualiRow, QualiSession } from './types';

/** Knockout Q1/Q2/Q3 from this season on; before it the extra columns mean something else (2005 aggregate). */
const KNOCKOUT_FROM = 2006;

function group(rows: Row[]): Map<string, Row[]> {
  const m = new Map<string, Row[]>();
  for (const r of rows) (m.get(r.raceId!) ?? m.set(r.raceId!, []).get(r.raceId!)!).push(r);
  return m;
}

/** Per race: how many drivers set a time in Q3 and in Q2. A driver who reached a session but set no time there makes this one short. */
export function sessionCounts(lastSessions: (QualiSession | null)[]): [number, number] {
  const n = (s: number) => lastSessions.filter((x) => x != null && x >= s).length;
  return [n(3), n(2)];
}

const mode = (xs: number[]) => {
  const c = new Map<number, number>();
  for (const x of xs) c.set(x, (c.get(x) ?? 0) + 1);
  return [...c].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? 0;
};

/** A season's cuts: the most common Q3 and Q2 counts, so one driver without a time doesn't move the line. Zeros dropped. */
export function seasonCuts(counts: [number, number][]): number[] {
  const out: number[] = [];
  for (const i of [0, 1]) { const m = mode(counts.map((c) => c[i]).filter((x) => x > 0)); if (m > 0 && !out.includes(m)) out.push(m); }
  return out;
}

/** The session a position implies, given the cuts: [10, 15] → P5 = 3, P12 = 2, P20 = 1. */
export function impliedSession(position: number, cuts: number[]): QualiSession {
  return (1 + cuts.filter((c) => position <= c).length) as QualiSession;
}

export function buildQualiRaces(t: Tables): QualiRace[] {
  const qualiByRace = group(t.qualifying);
  const resultsByRace = group(t.results);
  const drivers = new Map(t.drivers.map((d) => [d.driverId!, d]));
  const constructors = new Map(t.constructors.map((c) => [c.constructorId!, c]));
  const statuses = new Map(t.status.map((s) => [s.statusId!, s.status!]));

  const out: QualiRace[] = [];
  for (const race of t.races) {
    const qRows = qualiByRace.get(race.raceId!);
    if (!qRows?.length) continue;
    const results = resultsByRace.get(race.raceId!) ?? [];
    const resultOf = new Map(results.map((r) => [r.driverId!, r]));
    const extra = results.filter((r) => !qRows.some((q) => q.driverId === r.driverId));
    const entries = [...qRows.map((q) => ({ q, res: resultOf.get(q.driverId!) })), ...extra.map((res) => ({ q: undefined, res }))];

    const taken = new Set(entries.map((e) => drivers.get((e.q ?? e.res)!.driverId!)!.code).filter((c): c is string => !!c));
    const rows: QualiRow[] = entries.map(({ q, res }) => {
      const src = (q ?? res)!;
      const d = drivers.get(src.driverId!)!;
      const c = constructors.get(src.constructorId!)!;
      const code = driverCode(d.code, d.surname!, taken);
      taken.add(code);
      const times = (q ? [q.q1, q.q2, q.q3].map((x) => parseQualiTime(x ?? null)) : [null, null, null]) as QualiRow['times'];
      const timed = times.filter((x): x is number => x !== null);
      const last = times.findLastIndex((x) => x !== null);
      const position = q ? num(q.position) : null;
      const finish = res ? num(res.position) : null;
      return {
        driverId: num(d.driverId)!, code, name: `${d.forename} ${d.surname}`, constructorRef: c.constructorRef!, team: c.name!,
        position, times, bestMs: timed.length ? Math.min(...timed) : null, gapMs: null,
        lastSession: last >= 0 ? ((last + 1) as QualiSession) : null, tag: null,
        finish, status: res ? (statuses.get(res.statusId!) ?? null) : null,
        gained: position != null && finish != null ? position - finish : null,
      };
    });

    const fastest = Math.min(...rows.map((r) => r.bestMs ?? Infinity));
    for (const r of rows) if (r.bestMs != null) r.gapMs = r.bestMs - fastest;

    const pos = (r: QualiRow) => r.position ?? Infinity;
    rows.sort((a, b) => Number(a.bestMs === null) - Number(b.bestMs === null) || pos(a) - pos(b));

    out.push({ raceId: num(race.raceId)!, round: num(race.round)!, name: race.name!, date: race.date!, cuts: [], rows });
  }
  out.sort((a, b) => a.date.localeCompare(b.date));
  markCuts(out);
  return out;
}

/**
 * Dividers from 2006 on, per season. A driver with a time in a later session than their position implies
 * (a deleted time or exclusion moved them down) gets a tag; a driver with no time in the session they reached gets none.
 */
function markCuts(races: QualiRace[]): void {
  const bySeason = new Map<string, QualiRace[]>();
  for (const r of races) { const y = r.date.slice(0, 4); (bySeason.get(y) ?? bySeason.set(y, []).get(y)!).push(r); }
  for (const [y, rs] of bySeason) {
    if (Number(y) < KNOCKOUT_FROM) continue;
    const timed = (r: QualiRace) => r.rows.filter((x) => x.position != null);
    const cuts = seasonCuts(rs.filter((r) => r.rows.some((x) => x.bestMs != null)).map((r) => sessionCounts(timed(r).map((x) => x.lastSession))));
    for (const r of rs) {
      if (!r.rows.some((x) => x.bestMs != null)) continue;
      const field = timed(r).length;
      r.cuts = cuts.filter((c) => c < field);
      for (const x of r.rows) if (x.position != null && x.lastSession != null && x.lastSession > impliedSession(x.position, r.cuts)) x.tag = x.lastSession;
    }
  }
}
