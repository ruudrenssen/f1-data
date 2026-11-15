import { num, type Row } from './csv';
import { isRetirement } from './raceData';

export type OrderDriver = { driverId: number; constructorId: number };

/** Teams by forecast pace (lower ms first); within a team by head-to-head wins, then lower standingsPos. Teams missing from `teamMs` go last, in input order. */
export function predictOrder(drivers: OrderDriver[], teamMs: Map<number, number>, h2h: Map<number, number>, standingsPos: Map<number, number>): number[] {
  const idx = new Map(drivers.map((d, i) => [d.driverId, i]));
  const pace = (d: OrderDriver) => teamMs.get(d.constructorId) ?? Infinity;
  return [...drivers]
    .sort((a, b) =>
      pace(a) - pace(b) ||
      (pace(a) === Infinity && a.constructorId !== b.constructorId ? idx.get(a.driverId)! - idx.get(b.driverId)! : 0) ||
      (h2h.get(b.driverId) ?? 0) - (h2h.get(a.driverId) ?? 0) ||
      (standingsPos.get(a.driverId) ?? Infinity) - (standingsPos.get(b.driverId) ?? Infinity) ||
      idx.get(a.driverId)! - idx.get(b.driverId)!)
    .map((d) => d.driverId);
}

/** Times each driver finished ahead of a teammate (lower positionOrder) in the given races' results rows. */
export function headToHead(results: Row[]): Map<number, number> {
  const groups = new Map<string, Row[]>();
  for (const r of results) {
    const k = `${r.raceId}:${r.constructorId}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(r);
  }
  const out = new Map<number, number>();
  for (const rows of groups.values()) {
    for (const a of rows) {
      const id = num(a.driverId)!;
      const wins = rows.filter((b) => b !== a && num(a.positionOrder)! < num(b.positionOrder)!).length;
      if (rows.length > 1) out.set(id, (out.get(id) ?? 0) + wins);
    }
  }
  return out;
}

/** Share of result rows whose status is a retirement. */
export function retirementRate(results: Row[], statusById: Map<string, string>): number {
  if (!results.length) return 0;
  return results.filter((r) => isRetirement(statusById.get(r.statusId!) ?? '')).length / results.length;
}
