import { loadTable, num, type Row } from '../src/lib/csv';
import type { Lap } from '../src/lib/types';

let lapRows: Row[] | null = null;
const races = () => loadTable('races');

export function raceId(year: number, nameIncludes: string): number {
  const r = races().find((r) => r.year === String(year) && r.name!.includes(nameIncludes));
  if (!r) throw new Error(`no race ${year} ${nameIncludes}`);
  return Number(r.raceId);
}

export function lapsByDriver(id: number): Record<string, Lap[]> {
  lapRows ??= loadTable('lap_times');
  const out: Record<string, Lap[]> = {};
  for (const r of lapRows) {
    if (r.raceId !== String(id)) continue;
    (out[r.driverId!] ??= []).push({ lap: num(r.lap)!, ms: num(r.milliseconds)!, position: num(r.position) ?? 0 });
  }
  return out;
}

/** Synthetic race: `n` drivers × `laps` laps at `ms`, with optional overrides. */
export function synthetic(n: number, laps: number, ms: number, override: (driver: number, lap: number) => number | undefined = () => undefined) {
  const out: Record<string, Lap[]> = {};
  for (let d = 1; d <= n; d++) {
    out[d] = Array.from({ length: laps }, (_, i) => ({ lap: i + 1, ms: override(d, i + 1) ?? ms, position: d }));
  }
  return out;
}
