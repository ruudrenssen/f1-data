/**
 * Fetches stationary pit stop times from OpenF1 (api.openf1.org) into csv/stationary_stops.csv.
 * OpenF1 has them from the 2024 United States GP onwards. Run after each race and commit the CSV;
 * the site build itself never touches the network.
 */
import { writeFileSync } from 'node:fs';
import { loadTable, num } from '../src/lib/csv';
import { matchRace, matchRaceStops, toCsv, type OfDriver, type OfPit, type OfSession, type StationaryRow } from '../src/lib/openf1';

const API = 'https://api.openf1.org/v1';
const FIRST_YEAR = 2024;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function get<T>(path: string): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    await sleep(2100); // OpenF1's free tier allows 30 requests a minute
    const res = await fetch(`${API}${path}`);
    if (res.ok) return res.json() as Promise<T>;
    if (res.status === 404) return [] as T; // OpenF1 answers 404 for an empty result (e.g. a cancelled race)
    if (attempt < 4 && (res.status === 429 || res.status >= 500)) { await sleep(15000 * 2 ** attempt); continue; }
    throw new Error(`${res.status} ${path}`);
  }
}

const races = loadTable('races').map((r) => ({ raceId: num(r.raceId)!, date: r.date! }));
const codes = new Map(loadTable('drivers').map((d) => [d.driverId!, d.code]));
const resultsByRace = new Map<number, { driverId: number; code: string }[]>();
for (const r of loadTable('results')) {
  const code = codes.get(r.driverId!);
  if (!code) continue;
  const id = num(r.raceId)!;
  if (!resultsByRace.has(id)) resultsByRace.set(id, []);
  resultsByRace.get(id)!.push({ driverId: num(r.driverId)!, code });
}

const rows: StationaryRow[] = [];
let unmatchedStops = 0;
for (let year = FIRST_YEAR; year <= new Date().getUTCFullYear(); year++) {
  const sessions = await get<(OfSession & { session_key: number; date_end: string; location: string })[]>(`/sessions?year=${year}&session_name=Race`);
  for (const s of sessions) {
    if (Date.parse(s.date_end) > Date.now()) continue;
    const pits = await get<OfPit[]>(`/pit?session_key=${s.session_key}`);
    if (!pits.some((p) => p.stop_duration != null)) continue;
    const raceId = matchRace(s, races);
    if (raceId == null || !resultsByRace.has(raceId)) { console.warn(`skip ${year} ${s.location}: no matching race with results`); continue; }
    const drivers = await get<OfDriver[]>(`/drivers?session_key=${s.session_key}`);
    const m = matchRaceStops(raceId, resultsByRace.get(raceId)!, drivers, pits);
    rows.push(...m.rows);
    unmatchedStops += m.unmatched;
    console.log(`${year} ${s.location}: ${m.rows.length} stops${m.unmatched ? `, ${m.unmatched} unmatched` : ''}`);
  }
}
writeFileSync('csv/stationary_stops.csv', toCsv(rows));
console.log(`fetch-stops: ${rows.length} stops written, ${unmatchedStops} unmatched`);
