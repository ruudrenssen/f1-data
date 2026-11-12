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
export function pickDrivers(codes: string[], race: Pick<RaceFile, 'drivers'>): number[] {
  const withLaps = race.drivers.filter((d) => d.hasLaps);
  const picked = codes.map((c) => withLaps.find((d) => d.code === c)?.driverId).filter((id): id is number => id != null);
  return picked.length ? [...new Set(picked)] : withLaps.slice(0, 2).map((d) => d.driverId);
}
