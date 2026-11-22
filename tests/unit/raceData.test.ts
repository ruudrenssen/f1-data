import { describe, it, expect, beforeAll } from 'vitest';
import { isRetirement, driverCode, buildRaceFiles, buildSeasonFiles, buildIndex, loadTables } from '../../src/lib/raceData';
import type { RaceFile } from '../../src/lib/types';
import { raceId } from '../helpers';

describe('isRetirement', () => {
  it('treats finishers and lapped cars as finishers', () => {
    expect(isRetirement('Finished')).toBe(false);
    expect(isRetirement('+1 Lap')).toBe(false);
    expect(isRetirement('+3 Laps')).toBe(false);
  });
  it('treats other statuses as retirements', () => {
    expect(isRetirement('Hydraulics')).toBe(true);
    expect(isRetirement('Accident')).toBe(true);
  });
});

describe('driverCode', () => {
  it('keeps an existing code', () => expect(driverCode('HAM', 'Hamilton', new Set())).toBe('HAM'));
  it('derives a code from the surname', () => expect(driverCode(null, 'Senna', new Set())).toBe('SEN'));
  it('makes derived codes unique', () => expect(driverCode(null, 'Senna', new Set(['SEN']))).toBe('SEN2'));
  it('handles accents and spaces', () => expect(driverCode(null, 'de la Rosa', new Set())).toBe('DEL'));
});

describe('built files from the real data', () => {
  let races: RaceFile[];
  let abuDhabi: RaceFile;
  beforeAll(() => {
    races = buildRaceFiles(loadTables());
    abuDhabi = races.find((r) => r.race.raceId === raceId(2021, 'Abu Dhabi'))!;
  });

  it('describes 2021 Abu Dhabi', () => {
    expect(abuDhabi.drivers).toHaveLength(20);
    const ver = abuDhabi.drivers.find((d) => d.code === 'VER')!;
    expect(abuDhabi.laps[ver.driverId]).toHaveLength(58);
    expect(abuDhabi.pits.length).toBeGreaterThan(0);
    expect(abuDhabi.retirements.length).toBeGreaterThan(0);
    expect(abuDhabi.retirements.every((r) => r.status.length > 0)).toBe(true);
    expect(abuDhabi.neutralised).toContainEqual({ from: 53, to: 56 });
  });

  it('attaches stationary times from OpenF1 to 2024 Abu Dhabi', () => {
    const ad = races.find((r) => r.race.raceId === raceId(2024, 'Abu Dhabi'))!;
    expect(ad.stationary.length).toBeGreaterThan(15);
    expect(ad.stationary.every((s) => ad.drivers.some((d) => d.driverId === s.driverId))).toBe(true);
    expect(abuDhabi.stationary).toEqual([]);
  });

  it('marks drivers without laps', () => {
    expect(races.some((r) => r.drivers.some((d) => !d.hasLaps))).toBe(true);
  });

  it('only lists retirements for drivers who ran a lap, or on lap 0 for lap-1 retirements', () => {
    for (const r of races) for (const ret of r.retirements) {
      if (!r.laps[ret.driverId]) expect(ret.lap).toBe(0);
    }
  });

  it('records grid slots and who started', () => {
    const hu = races.find((r) => r.race.raceId === raceId(2021, 'Hungarian'))!;
    const by = (c: string, r = hu) => r.drivers.find((d) => d.code === c)!;
    expect(by('HAM')).toMatchObject({ grid: 1, started: true, hasLaps: true });
    expect(by('GIO')).toMatchObject({ grid: 0, started: true });
    expect(by('BOT')).toMatchObject({ grid: 2, started: true, hasLaps: false });
    expect(hu.retirements).toContainEqual({ driverId: by('BOT').driverId, lap: 0, status: expect.any(String) });
    expect(by('MAZ', abuDhabi)).toMatchObject({ started: false, hasLaps: false });
    expect(abuDhabi.drivers.filter((d) => d.started)).toHaveLength(19);
  });

  it('never marks a non-classified-start (F, W) as started', () => {
    for (const r of races) for (const d of r.drivers) if (!d.hasLaps && d.started) expect(r.retirements.some((x) => x.driverId === d.driverId && x.lap === 0)).toBe(true);
  });

  it('keeps driver codes unique within each race', () => {
    for (const r of races) expect(new Set(r.drivers.map((d) => d.code)).size).toBe(r.drivers.length);
  });

  it('builds a season file per year and a sorted index', () => {
    const seasons = buildSeasonFiles(races);
    const s2021 = seasons.find((s) => s.year === 2021)!;
    expect(s2021.races.find((r) => r.raceId === abuDhabi.race.raceId)!.teams.length).toBe(10);
    expect(s2021.races.find((r) => r.raceId === abuDhabi.race.raceId)!.pits.fieldMs).toBeNull();
    const ad2024 = seasons.find((s) => s.year === 2024)!.races.find((r) => r.raceId === raceId(2024, 'Abu Dhabi'))!.pits;
    expect(ad2024.teams.length).toBe(10);
    expect(ad2024.fieldMs).toBeGreaterThan(1500);
    expect(ad2024.fieldMs).toBeLessThan(5000);
    const index = buildIndex(races);
    const ids2024 = index.seasons.find((s) => s.year === 2024)!.stationaryRaceIds;
    expect(ids2024[0]).toBe(raceId(2024, 'United States'));
    expect(ids2024.at(-1)).toBe(raceId(2024, 'Abu Dhabi'));
    expect(index.seasons.find((s) => s.year === 2021)!.stationaryRaceIds).toEqual([]);
    const years = index.seasons.map((s) => s.year);
    expect(years).toEqual([...years].sort((a, b) => a - b));
    const rounds = index.seasons[0].races.map((r) => r.round);
    expect(rounds).toEqual([...rounds].sort((a, b) => a - b));
  });
});
