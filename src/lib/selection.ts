import type { Measure } from './gridView';
import type { GridFile, ChampEntry, Driver, ChampRound, ChampionshipIndex, CircuitsFile, ForecastFile, ForecastIndex, IndexFile, QualiFile, QualiIndex, RaceFile } from './types';

const int = (v: string | null) => (v != null && /^\d+$/.test(v) ? Number(v) : null);

/** Season + race from the URL; anything unknown falls back to the latest race with data. */
export function parseLapSelection(params: URLSearchParams, index: IndexFile): { season: number; raceId: number } {
  const raceParam = int(params.get('race'));
  const seasonParam = int(params.get('season'));
  const owner = index.seasons.find((s) => s.races.some((r) => r.raceId === raceParam));
  if (owner && (seasonParam == null || seasonParam === owner.year)) return { season: owner.year, raceId: raceParam! };
  const season = index.seasons.find((s) => s.year === seasonParam) ?? index.seasons.at(-1)!;
  return { season: season.year, raceId: season.races.at(-1)!.raceId };
}

/** Driver ids for the requested codes; unknown codes and drivers without laps are dropped. */
/** Who can be picked: drivers with laps, or (positions mode) everyone who started. */
export type Eligible = (d: Driver) => boolean;
const hasLaps: Eligible = (d) => d.hasLaps;

export function pickDrivers(codes: string[], race: Pick<RaceFile, 'drivers'>, fallbackCount = 2, eligible: Eligible = hasLaps): number[] {
  const withLaps = race.drivers.filter(eligible);
  const picked = codes.map((c) => withLaps.find((d) => d.code === c)?.driverId).filter((id): id is number => id != null);
  return picked.length ? [...new Set(picked)] : withLaps.slice(0, fallbackCount).map((d) => d.driverId);
}

/** Season + from/to races; invalid races fall back to the season's last two (or the only one twice). */
export function parseProgressSelection(params: URLSearchParams, index: IndexFile): { season: number; from: number; to: number } {
  const season = index.seasons.find((s) => s.year === int(params.get('season'))) ?? index.seasons.at(-1)!;
  const ids = season.races.map((r) => r.raceId);
  const from = int(params.get('from'));
  const to = int(params.get('to'));
  if (from != null && to != null && ids.includes(from) && ids.includes(to)) return { season: season.year, from, to };
  return { season: season.year, from: ids.at(-2) ?? ids.at(-1)!, to: ids.at(-1)! };
}

/** Keeps the selection when switching races: matched by driverId, since derived codes differ per race. */
export function carryDrivers(prevIds: number[], race: Pick<RaceFile, 'drivers'>, fallbackCount = 2, eligible: Eligible = hasLaps): number[] {
  const ids = prevIds.filter((id) => race.drivers.some((d) => d.driverId === id && eligible(d)));
  return ids.length ? ids : pickDrivers([], race, fallbackCount, eligible);
}

export type PitSelection = { season: number; race: number | 'season' };

/** Season + one race or the whole season (the fallback); only races with stationary times count. */
export function parsePitSelection(params: URLSearchParams, index: IndexFile): PitSelection {
  const seasons = index.seasons.filter((s) => s.stationaryRaceIds.length > 0);
  const season = seasons.find((s) => s.year === int(params.get('season'))) ?? seasons.at(-1)!;
  const race = int(params.get('race'));
  return { season: season.year, race: race != null && season.stationaryRaceIds.includes(race) ? race : 'season' };
}

/** The race winner: the first driver in finishing order who has lap times. */
export function winner(race: Pick<RaceFile, 'drivers'>): number {
  return race.drivers.find((d) => d.hasLaps)!.driverId;
}

/** Gap reference from the `gap` URL param: `off` → lap-time mode (null); unknown or missing → the winner. */
export function parseGap(param: string | null, race: Pick<RaceFile, 'drivers'>): number | null {
  if (param === 'off') return null;
  return race.drivers.find((d) => d.code === param && d.hasLaps)?.driverId ?? winner(race);
}

export type LapMode = 'laps' | 'gap' | 'positions';

/** Lap chart mode from the `mode` URL param; old links without it: `gap=off` → laps, otherwise gap. */
export function parseMode(mode: string | null, gap: string | null): LapMode {
  if (mode === 'laps' || mode === 'gap' || mode === 'positions') return mode;
  return gap === 'off' ? 'laps' : 'gap';
}

/** Keeps the reference when switching races if they have laps there, else the new race's winner. */
export function carryReference(prevRef: number, race: Pick<RaceFile, 'drivers'>): number {
  return race.drivers.some((d) => d.driverId === prevRef && d.hasLaps) ? prevRef : winner(race);
}

/** The reference driver is always part of the selection. */
export function withReference(ids: number[], refId: number | null): number[] {
  return refId == null || ids.includes(refId) ? ids : [...ids, refId];
}

export type CircuitSelection = { view: 'network' | 'grid'; period: string; circuit: string | null };

/** Invalid view/period fall back to network / first period; a circuit not in the period is dropped. */
export function parseCircuitSelection(params: URLSearchParams, file: CircuitsFile): CircuitSelection {
  const view = params.get('view') === 'grid' ? 'grid' : 'network';
  const p = file.periods.find((x) => x.id === params.get('period')) ?? file.periods[0];
  const ref = params.get('circuit');
  const circuit = ref && p.circuits.some((c) => c.ref === ref) ? ref : null;
  return { view, period: p.id, circuit };
}

export function circuitParams(sel: CircuitSelection): URLSearchParams {
  const p = new URLSearchParams({ view: sel.view, period: sel.period });
  if (sel.circuit) p.set('circuit', sel.circuit);
  return p;
}

export type ChampMode = 'drivers' | 'constructors';
/** Entries switched on when nothing (valid) is asked for: the top of the standings. */
export const DEFAULT_SHOWN = 3;

/** Season (unknown → latest) and mode (unknown, or constructors before 1958 → drivers); `show` is the raw ref list. */
export function parseChampionshipSelection(params: URLSearchParams, index: ChampionshipIndex): { season: number; mode: ChampMode; show: string[] } {
  const s = index.seasons.find((x) => x.year === int(params.get('season'))) ?? index.seasons.at(-1)!;
  const mode: ChampMode = params.get('mode') === 'constructors' && s.hasConstructors ? 'constructors' : 'drivers';
  return { season: s.year, mode, show: (params.get('show') ?? '').split(',').filter(Boolean) };
}

/** Refs present in `entries`, in standings order; none left → the first DEFAULT_SHOWN. */
export function pickEntries(refs: string[], entries: Pick<ChampEntry, 'ref'>[]): string[] {
  const kept = entries.filter((e) => refs.includes(e.ref)).map((e) => e.ref);
  return kept.length ? kept : entries.slice(0, DEFAULT_SHOWN).map((e) => e.ref);
}

/** `round` is the 1-based round number; leave it out for the default (last run round). */
export function championshipParams(season: number, mode: ChampMode, show: string[], round?: number): URLSearchParams {
  const p = new URLSearchParams({ season: String(season), mode, show: show.join(',') });
  if (round != null) p.set('round', String(round));
  return p;
}

/** Index of the last run round (0 when none has run). */
export function lastRunRound(rounds: Pick<ChampRound, 'done'>[]): number {
  return Math.max(0, rounds.findLastIndex((r) => r.done));
}

/** Round index from the URL's 1-based `round`; unknown or unrun rounds → the last run round. */
export function parseChampionshipRound(params: URLSearchParams, rounds: Pick<ChampRound, 'round' | 'done'>[]): number {
  const n = int(params.get('round'));
  const i = rounds.findIndex((r) => r.round === n);
  return i >= 0 && rounds[i].done ? i : lastRunRound(rounds);
}

export type ForecastTab = 'pace' | 'order' | 'chances';

/** Unknown season → the latest. */
export function parseForecastSeason(params: URLSearchParams, index: ForecastIndex): number {
  const y = int(params.get('season'));
  return y != null && index.seasons.includes(y) ? y : index.seasons.at(-1)!;
}

/** The first GP not run yet, or the last GP once the season is over. */
export function defaultForecastRound(file: Pick<ForecastFile, 'rounds'>): number {
  return (file.rounds.find((r) => !r.done) ?? file.rounds.at(-1)!).raceId;
}

/** A race of this season, else the default GP. */
export function parseForecastRace(params: URLSearchParams, file: Pick<ForecastFile, 'rounds'>): number {
  const id = int(params.get('race'));
  return id != null && file.rounds.some((r) => r.raceId === id) ? id : defaultForecastRound(file);
}

export function parseForecastTab(param: string | null): ForecastTab {
  return param === 'order' || param === 'chances' ? param : 'pace';
}

export type QualiTab = 'race' | 'season';
export type QualiMode = 'drivers' | 'teams';
export type QualiSelection = { season: number; tab: QualiTab; raceId: number | null; mode: QualiMode };

/** Unknown season → the latest; unknown tab → race; unknown mode → drivers. The race is checked against the season's file later. */
export function parseQualifyingSelection(params: URLSearchParams, index: QualiIndex): Omit<QualiSelection, 'raceId'> & { race: number | null } {
  const y = int(params.get('season'));
  const season = y != null && index.seasons.some((s) => s.year === y) ? y : index.seasons.at(-1)!.year;
  const tab: QualiTab = params.get('tab') === 'season' ? 'season' : 'race';
  const mode: QualiMode = params.get('mode') === 'teams' ? 'teams' : 'drivers';
  return { season, tab, race: int(params.get('race')), mode };
}

/** The race if the season has it, else the season's last race with lap times (some rows have positions only), else its last race. */
export function pickQualiRace(race: number | null, file: Pick<QualiFile, 'races'>): number {
  if (file.races.some((r) => r.raceId === race)) return race!;
  return (file.races.findLast((r) => r.rows.some((x) => x.bestMs != null)) ?? file.races.at(-1)!).raceId;
}

/** The race only matters on the race tab, the mode only on the season tab. */
export function qualifyingParams(sel: QualiSelection): URLSearchParams {
  const p = new URLSearchParams({ season: String(sel.season), tab: sel.tab });
  if (sel.tab === 'race' && sel.raceId != null) p.set('race', String(sel.raceId));
  if (sel.tab === 'season') p.set('mode', sel.mode);
  return p;
}

export type GridSelection = { period: string; measure: Measure; circuit: string | null };
const GRID_DEFAULT_PERIOD = '2000';

/** Unknown period → since 2000, unknown measure → win; a circuit not listed in the period is dropped. */
export function parseGridSelection(params: URLSearchParams, file: Pick<GridFile, 'periods'>): GridSelection {
  const p = file.periods.find((x) => x.id === params.get('period')) ?? file.periods.find((x) => x.id === GRID_DEFAULT_PERIOD) ?? file.periods[0];
  const measure: Measure = params.get('measure') === 'podium' ? 'podium' : 'win';
  const ref = params.get('circuit');
  return { period: p.id, measure, circuit: ref && p.circuits.some((c) => c.ref === ref) ? ref : null };
}

export function gridParams(sel: GridSelection): URLSearchParams {
  const p = new URLSearchParams({ period: sel.period, measure: sel.measure });
  if (sel.circuit) p.set('circuit', sel.circuit);
  return p;
}
