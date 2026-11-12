import type { IndexFile, RaceFile } from './types';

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
export function pickDrivers(codes: string[], race: Pick<RaceFile, 'drivers'>, fallbackCount = 2): number[] {
  const withLaps = race.drivers.filter((d) => d.hasLaps);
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
export function carryDrivers(prevIds: number[], race: Pick<RaceFile, 'drivers'>, fallbackCount = 2): number[] {
  const ids = prevIds.filter((id) => race.drivers.some((d) => d.driverId === id && d.hasLaps));
  return ids.length ? ids : pickDrivers([], race, fallbackCount);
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

/** Keeps the reference when switching races if they have laps there, else the new race's winner. */
export function carryReference(prevRef: number, race: Pick<RaceFile, 'drivers'>): number {
  return race.drivers.some((d) => d.driverId === prevRef && d.hasLaps) ? prevRef : winner(race);
}

/** The reference driver is always part of the selection. */
export function withReference(ids: number[], refId: number | null): number[] {
  return refId == null || ids.includes(refId) ? ids : [...ids, refId];
}
