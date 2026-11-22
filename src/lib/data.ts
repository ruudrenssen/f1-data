import type { ChampionshipFile, ChampionshipIndex, CircuitsFile, ForecastFile, ForecastIndex, GoatsFile, GridFile, IndexFile, QualiFile, QualiIndex, RaceFile, SeasonFile } from './types';

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`${res.status} ${path}`);
  return res.json() as Promise<T>;
}

export const fetchGrid = () => getJson<GridFile>('/data/grid.json');
export const fetchGoats = () => getJson<GoatsFile>('/data/goats.json');
export const fetchIndex = () => getJson<IndexFile>('/data/index.json');
export const fetchRace = (raceId: number) => getJson<RaceFile>(`/data/races/${raceId}.json`);
export const fetchSeason = (year: number) => getJson<SeasonFile>(`/data/seasons/${year}.json`);
export const fetchCircuits = () => getJson<CircuitsFile>('/data/circuits.json');
export const fetchChampionshipIndex = () => getJson<ChampionshipIndex>('/data/championship/index.json');
export const fetchChampionship = (year: number) => getJson<ChampionshipFile>(`/data/championship/${year}.json`);
export const fetchForecastIndex = () => getJson<ForecastIndex>('/data/forecast/index.json');
export const fetchQualifyingIndex = () => getJson<QualiIndex>('/data/qualifying/index.json');
export const fetchQualifying = (year: number) => getJson<QualiFile>(`/data/qualifying/${year}.json`);
export const fetchForecast = (year: number) => getJson<ForecastFile>(`/data/forecast/${year}.json`);
