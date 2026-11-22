import { describe, it, expect } from 'vitest';
import { defaultForecastRound, parseForecastRace, parseForecastSeason, parseForecastTab, carryDrivers, championshipParams, lastRunRound, parseChampionshipRound, parseChampionshipSelection, pickEntries, circuitParams, parseCircuitSelection, carryReference, parseGap, parseMode, parseLapSelection, parsePitSelection, parseProgressSelection, pickDrivers, winner, withReference, parseQualifyingSelection, pickQualiRace, qualifyingParams } from '../../src/lib/selection';
import type { ForecastFile, ChampEntry, ChampionshipIndex, CircuitsFile, Driver, IndexFile, QualiRace, RaceFile } from '../../src/lib/types';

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

const d = (driverId: number, code: string, hasLaps = true): Driver => ({ driverId, code, name: code, constructorId: 1, constructorRef: 'x', team: 'X', hasLaps, grid: driverId, started: hasLaps });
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

describe('gap reference', () => {
  it('parseGap', () => {
    expect(parseGap('off', race)).toBeNull();
    expect(parseGap(null, race)).toBe(1);
    expect(parseGap('NOR', race)).toBe(3);
    expect(parseGap('DNS', race)).toBe(1);
    expect(parseGap('XXX', race)).toBe(1);
  });
  it('winner is the first finisher with laps', () => {
    expect(winner({ drivers: [d(2, 'DNS', false), d(3, 'NOR')] })).toBe(3);
  });
  it('carryReference keeps a driver who raced, else the winner', () => {
    expect(carryReference(4, race)).toBe(4);
    expect(carryReference(99, race)).toBe(1);
  });
  it('withReference adds the reference once', () => {
    expect(withReference([3], 1)).toEqual([3, 1]);
    expect(withReference([1, 3], 1)).toEqual([1, 3]);
    expect(withReference([3], null)).toEqual([3]);
  });
  it('pickDrivers takes a fallback count', () => {
    expect(pickDrivers([], race, 5)).toEqual([1, 3, 4]);
  });
});

describe('parseCircuitSelection', () => {
  const info = (ref: string, circuitId: number) => ({ circuitId, ref, name: ref, races: 5 });
  const period = (id: string, refs: string[]) => ({
    id, label: id, from: 2014, to: 2025, circuits: refs.map((r, i) => info(r, i + 1)), order: refs.map((_, i) => i),
    r: refs.map(() => refs.map(() => null)), n: refs.map(() => refs.map(() => 0)),
  });
  const file: CircuitsFile = { periods: [period('2014', ['monza', 'vegas']), period('2014-2021', ['monza']), period('2022', ['monza'])] };
  const parse = (q: string) => parseCircuitSelection(new URLSearchParams(q), file);

  it('defaults to network, first period, no circuit', () => expect(parse('')).toEqual({ view: 'network', period: '2014', circuit: null }));
  it('reads valid values', () => expect(parse('view=grid&period=2022&circuit=monza')).toEqual({ view: 'grid', period: '2022', circuit: 'monza' }));
  it('falls back on invalid view and period', () => expect(parse('view=map&period=1999')).toMatchObject({ view: 'network', period: '2014' }));
  it('drops a circuit that is not in the period', () => expect(parse('period=2014-2021&circuit=vegas').circuit).toBeNull());
  it('writes params without an empty circuit', () => {
    expect(circuitParams({ view: 'grid', period: '2022', circuit: null }).toString()).toBe('view=grid&period=2022');
    expect(circuitParams({ view: 'network', period: '2014', circuit: 'monza' }).toString()).toBe('view=network&period=2014&circuit=monza');
  });
});

describe('championship selection', () => {
  const idx: ChampionshipIndex = { seasons: [{ year: 1957, hasConstructors: false }, { year: 2021, hasConstructors: true }] };
  const entries = ['a', 'b', 'c', 'd', 'e'].map((ref) => ({ ref }) as ChampEntry);

  it('falls back to the latest season and drivers', () => expect(parseChampionshipSelection(new URLSearchParams('season=1800&mode=x'), idx)).toEqual({ season: 2021, mode: 'drivers', show: [] }));
  it('refuses constructors before 1958', () => expect(parseChampionshipSelection(new URLSearchParams('season=1957&mode=constructors'), idx).mode).toBe('drivers'));
  it('reads the shown refs', () => expect(parseChampionshipSelection(new URLSearchParams('season=2021&mode=constructors&show=b,a'), idx)).toEqual({ season: 2021, mode: 'constructors', show: ['b', 'a'] }));
  it('keeps known refs in standings order', () => expect(pickEntries(['d', 'nobody', 'b'], entries)).toEqual(['b', 'd']));
  it('defaults to the top 3', () => expect(pickEntries(['nobody'], entries)).toEqual(['a', 'b', 'c']));
  it('writes the URL', () => expect(championshipParams(2021, 'drivers', ['a', 'b']).toString()).toBe('season=2021&mode=drivers&show=a%2Cb'));
  const rounds = [1, 2, 3, 4].map((round, i) => ({ round, done: i < 3 }));
  it('finds the last run round', () => expect(lastRunRound(rounds)).toBe(2));
  it('round defaults to the last run round', () => expect(parseChampionshipRound(new URLSearchParams(''), rounds)).toBe(2));
  it('reads a run round', () => expect(parseChampionshipRound(new URLSearchParams('round=1'), rounds)).toBe(0));
  it('ignores unrun, unknown and junk rounds', () => {
    for (const q of ['round=4', 'round=99', 'round=x', 'round=0']) expect(parseChampionshipRound(new URLSearchParams(q), rounds)).toBe(2);
  });
  it('writes the round when given', () => expect(championshipParams(2021, 'drivers', ['a'], 5).toString()).toBe('season=2021&mode=drivers&show=a&round=5'));
});

describe('forecast selection', () => {
  const mk = (done: boolean[]) => ({ year: 2026, rounds: done.map((d, i) => ({ raceId: i + 1, done: d })) } as unknown as ForecastFile);
  const file = mk([true, false, false]);
  const doneFile = mk([true, true, true]);
  it('defaults to the next unrun GP', () => { expect(defaultForecastRound(file)).toBe(2); });
  it('defaults to the last GP once the season is over', () => { expect(defaultForecastRound(doneFile)).toBe(3); });
  it('keeps a race of this season, drops others', () => {
    expect(parseForecastRace(new URLSearchParams('race=1'), file)).toBe(1);
    expect(parseForecastRace(new URLSearchParams('race=999'), file)).toBe(2);
    expect(parseForecastRace(new URLSearchParams('race=abc'), file)).toBe(2);
  });
  it('unknown season → latest; unknown tab → pace', () => {
    expect(parseForecastSeason(new URLSearchParams('season=1990'), { seasons: [2014, 2026] })).toBe(2026);
    expect(parseForecastSeason(new URLSearchParams('season=2014'), { seasons: [2014, 2026] })).toBe(2014);
    expect(parseForecastTab('chances')).toBe('chances');
    expect(parseForecastTab('nope')).toBe('pace');
    expect(parseForecastTab(null)).toBe('pace');
  });
});

describe('qualifying selection', () => {
  const idx = { seasons: [{ year: 2025, races: 24, totalRaces: 24 }, { year: 2026, races: 20, totalRaces: 23 }] };
  it('defaults to the latest season, race tab, drivers', () =>
    expect(parseQualifyingSelection(new URLSearchParams(''), idx)).toEqual({ season: 2026, tab: 'race', race: null, mode: 'drivers' }));
  it('falls back on unknown values', () =>
    expect(parseQualifyingSelection(new URLSearchParams('season=1890&tab=x&mode=y&race=abc'), idx)).toEqual({ season: 2026, tab: 'race', race: null, mode: 'drivers' }));
  it('reads known values', () =>
    expect(parseQualifyingSelection(new URLSearchParams('season=2025&tab=season&mode=teams&race=1150'), idx)).toEqual({ season: 2025, tab: 'season', race: 1150, mode: 'teams' }));
  it('picks the race, or the last one when unknown', () => {
    const timed = (raceId: number, bestMs: number | null) => ({ raceId, rows: [{ bestMs }] }) as QualiRace;
    const file = { races: [timed(1, 80000), timed(2, 81000), timed(3, null)] };
    expect(pickQualiRace(1, file)).toBe(1);
    expect(pickQualiRace(3, file)).toBe(3);
    expect(pickQualiRace(999999, file)).toBe(2);
    expect(pickQualiRace(null, file)).toBe(2);
    expect(pickQualiRace(null, { races: [timed(3, null)] })).toBe(3);
  });
  it('puts race on the race tab and mode on the season tab', () => {
    expect(qualifyingParams({ season: 2025, tab: 'race', raceId: 1150, mode: 'teams' }).toString()).toBe('season=2025&tab=race&race=1150');
    expect(qualifyingParams({ season: 2025, tab: 'season', raceId: 1150, mode: 'teams' }).toString()).toBe('season=2025&tab=season&mode=teams');
  });
});

describe('lap chart mode', () => {
  it('parseMode', () => {
    expect(parseMode('positions', null)).toBe('positions');
    expect(parseMode(null, 'off')).toBe('laps');
    expect(parseMode(null, 'HAM')).toBe('gap');
    expect(parseMode(null, null)).toBe('gap');
    expect(parseMode('bogus', 'off')).toBe('laps');
    expect(parseMode('laps', 'HAM')).toBe('laps');
    expect(parseMode('gap', 'off')).toBe('gap');
  });
});

describe('eligible drivers', () => {
  const started = (dr: Driver) => dr.started || dr.driverId === 2;
  it('positions mode can pick a starter without laps', () => {
    expect(pickDrivers(['DNS'], race)).toEqual([1, 3]);
    expect(pickDrivers(['DNS'], race, 2, started)).toEqual([2]);
    expect(carryDrivers([2], race, 2, started)).toEqual([2]);
    expect(carryDrivers([2], race)).toEqual([1, 3]);
  });
});

describe('parseGridSelection', async () => {
  const { parseGridSelection, gridParams } = await import('../../src/lib/selection');
  const c = (ref: string) => ({ ref, name: ref, races: 10, slots: [], furthestWinner: null });
  const per = (id: string, refs: string[]) => ({ id, label: id, from: 2000, races: 10, overall: [], circuits: refs.map(c) });
  const file = { periods: [per('all', ['monaco']), per('2000', ['monaco', 'monza']), per('2014', ['monaco'])] };
  const parse = (q: string) => parseGridSelection(new URLSearchParams(q), file);

  it('defaults to since 2000, win, no circuit', () => expect(parse('')).toEqual({ period: '2000', measure: 'win', circuit: null }));
  it('keeps a valid selection', () => expect(parse('period=2014&measure=podium&circuit=monaco')).toEqual({ period: '2014', measure: 'podium', circuit: 'monaco' }));
  it('drops a circuit missing from the period', () => expect(parse('period=all&circuit=monza').circuit).toBeNull());
  it('unknown period and measure fall back', () => expect(parse('period=1999&measure=x')).toMatchObject({ period: '2000', measure: 'win' }));
  it('gridParams omits an empty circuit', () => {
    expect(gridParams({ period: '2000', measure: 'win', circuit: null }).toString()).toBe('period=2000&measure=win');
    expect(gridParams({ period: 'all', measure: 'podium', circuit: 'monaco' }).toString()).toBe('period=all&measure=podium&circuit=monaco');
  });
});
