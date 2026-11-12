import { describe, it, expect } from 'vitest';
import { parseLapSelection, pickDrivers } from '../../src/lib/selection';
import type { Driver, IndexFile, RaceFile } from '../../src/lib/types';

const meta = (raceId: number, year: number, round: number) => ({ raceId, year, round, name: `R${raceId}`, date: '' });
const index: IndexFile = {
  seasons: [
    { year: 2023, races: [meta(1, 2023, 1), meta(2, 2023, 2)] },
    { year: 2024, races: [meta(3, 2024, 1), meta(4, 2024, 2)] },
  ],
};

describe('parseLapSelection', () => {
  it('keeps a valid race', () => {
    expect(parseLapSelection(new URLSearchParams('season=2023&race=1'), index)).toEqual({ season: 2023, raceId: 1 });
  });
  it('falls back to the latest race for an unknown season', () => {
    expect(parseLapSelection(new URLSearchParams('season=1900'), index)).toEqual({ season: 2024, raceId: 4 });
  });
  it('falls back to the latest race of the season for an unknown race', () => {
    expect(parseLapSelection(new URLSearchParams('season=2023&race=99'), index)).toEqual({ season: 2023, raceId: 2 });
  });
  it('derives the season from a race when season is missing', () => {
    expect(parseLapSelection(new URLSearchParams('race=3'), index)).toEqual({ season: 2024, raceId: 3 });
  });
});

const d = (driverId: number, code: string, hasLaps = true): Driver => ({ driverId, code, name: code, constructorId: 1, constructorRef: 'x', team: 'X', hasLaps });
const race = { drivers: [d(1, 'VER'), d(2, 'DNS', false), d(3, 'NOR'), d(4, 'LEC')] } as RaceFile;

describe('pickDrivers', () => {
  it('drops unknown codes', () => expect(pickDrivers(['VER', 'XXX'], race)).toEqual([1]));
  it('drops drivers without laps', () => expect(pickDrivers(['DNS', 'NOR'], race)).toEqual([3]));
  it('defaults to the first two finishers with laps', () => expect(pickDrivers([], race)).toEqual([1, 3]));
});
