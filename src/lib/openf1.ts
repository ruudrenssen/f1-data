/** Matching OpenF1 (api.openf1.org) pit data to the Ergast-style tables. Pure: the fetching lives in scripts/fetch-stops.ts. */

export type OfSession = { date_start: string; gmt_offset: string };
export type OfDriver = { driver_number: number; name_acronym: string };
export type OfPit = { driver_number: number; lap_number: number; stop_duration: number | null };
export type StationaryRow = { raceId: number; driverId: number; lap: number; milliseconds: number };

/** The session's date at the track, which is how races.csv dates races. */
export function localDate(s: OfSession): string {
  const [h, m] = s.gmt_offset.replace('-', '').split(':').map(Number);
  const sign = s.gmt_offset.startsWith('-') ? -1 : 1;
  return new Date(Date.parse(s.date_start) + sign * (h * 60 + m) * 60_000).toISOString().slice(0, 10);
}

const DAY = 86_400_000;

/**
 * Our race within a day of the session's local date. races.csv isn't consistent for night races
 * (Las Vegas 2024 is dated by local day, 2025 by UTC day); races are a week apart, so ±1 day is safe.
 */
export function matchRace(s: OfSession, races: { raceId: number; date: string }[]): number | null {
  const d = Date.parse(localDate(s));
  let best: { raceId: number; gap: number } | null = null;
  for (const r of races) {
    const gap = Math.abs(Date.parse(r.date) - d);
    if (gap <= DAY && (!best || gap < best.gap)) best = { raceId: r.raceId, gap };
  }
  return best?.raceId ?? null;
}

/** Car number → acronym (OpenF1) → our driver code in that race's results. Stops without a stationary time are skipped. */
export function matchRaceStops(
  raceId: number, ours: { driverId: number; code: string }[], drivers: OfDriver[], pits: OfPit[],
): { rows: StationaryRow[]; unmatched: number } {
  const acronym = new Map(drivers.map((d) => [d.driver_number, d.name_acronym]));
  const byCode = new Map(ours.map((d) => [d.code, d.driverId]));
  const rows: StationaryRow[] = [];
  let unmatched = 0;
  for (const p of pits) {
    if (p.stop_duration == null) continue;
    const driverId = byCode.get(acronym.get(p.driver_number) ?? '');
    if (driverId == null) { unmatched++; continue; }
    rows.push({ raceId, driverId, lap: p.lap_number, milliseconds: Math.round(p.stop_duration * 1000) });
  }
  return { rows, unmatched };
}

export function toCsv(rows: StationaryRow[]): string {
  return `raceId,driverId,lap,milliseconds\n${rows.map((r) => `${r.raceId},${r.driverId},${r.lap},${r.milliseconds}`).join('\n')}${rows.length ? '\n' : ''}`;
}
