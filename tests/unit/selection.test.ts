import { describe, it, expect } from 'vitest';
import { carryDrivers, parseLapSelection, parsePitSelection, parseProgressSelection, pickDrivers } from '../../src/lib/selection';
import type { Driver, IndexFile, RaceFile } from '../../src/lib/types';

const meta = (raceId: number, year: number, round: number) => ({ raceId, year, round, name: `R${raceId}`, date: '' });
const index: IndexFile = {
  seasons: [
    { year: 2023, stationaryRaceIds: [1, 2], races: [meta(1, 2023, 1), meta(2, 2023, 2)] },
    { year: 2024, stationaryRaceIds: [4], races: [meta(3, 2024, 1), meta(4, 2024, 2)] },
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

describe('parseProgressSelection', () => {
  const oneRace: IndexFile = { seasons: [...index.seasons, { year: 2025, stationaryRaceIds: [5], races: [meta(5, 2025, 1)] }] };
  it('keeps a valid pair', () => {
    expect(parseProgressSelection(new URLSearchParams('season=2023&from=1&to=2'), index)).toEqual({ season: 2023, from: 1, to: 2 });
  });
  it('falls back to the last two races when from is invalid', () => {
    expect(parseProgressSelection(new URLSearchParams('season=2024&from=99&to=4'), index)).toEqual({ season: 2024, from: 3, to: 4 });
  });
  it('uses the same race twice in a one-race season', () => {
    expect(parseProgressSelection(new URLSearchParams('season=2025'), oneRace)).toEqual({ season: 2025, from: 5, to: 5 });
  });
  it('falls back to the latest season', () => {
    expect(parseProgressSelection(new URLSearchParams(''), index)).toEqual({ season: 2024, from: 3, to: 4 });
  });
});

describe('carryDrivers', () => {
  const next = { drivers: [d(10, 'FAB'), d(11, 'ALO'), d(12, 'NOL', false)] } as RaceFile;
  it('carries drivers by id, not by code', () => {
    // driver 5 was "FAB" in the previous race; driver 10 is a different FAB here.
    expect(carryDrivers([5, 11], next)).toEqual([11]);
  });
  it('drops drivers without laps and falls back to defaults when none remain', () => {
    expect(carryDrivers([12], next)).toEqual([10, 11]);
  });
});

describe('parsePitSelection', () => {
  const withOld: IndexFile = { seasons: [{ year: 1990, stationaryRaceIds: [], races: [meta(9, 1990, 1)] }, ...index.seasons, { year: 2025, stationaryRaceIds: [], races: [meta(5, 2025, 1)] }] };
  it('keeps a valid race', () => {
    expect(parsePitSelection(new URLSearchParams('season=2023&race=2'), withOld)).toEqual({ season: 2023, race: 2 });
  });
  it('keeps the whole season', () => {
    expect(parsePitSelection(new URLSearchParams('season=2023&race=season'), withOld)).toEqual({ season: 2023, race: 'season' });
  });
  it('defaults to the whole season for a missing or unknown race', () => {
    expect(parsePitSelection(new URLSearchParams('season=2023&race=3'), withOld)).toEqual({ season: 2023, race: 'season' });
  });
  it('ignores a race without stationary times', () => {
    expect(parsePitSelection(new URLSearchParams('season=2024&race=3'), withOld)).toEqual({ season: 2024, race: 'season' });
  });
  it('falls back to the latest season with stationary times', () => {
    expect(parsePitSelection(new URLSearchParams('season=1990'), withOld)).toEqual({ season: 2024, race: 'season' });
    expect(parsePitSelection(new URLSearchParams(''), withOld)).toEqual({ season: 2024, race: 'season' });
  });
});
