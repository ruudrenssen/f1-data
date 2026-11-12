import { describe, it, expect } from 'vitest';
import { localDate, matchRace, matchRaceStops, toCsv } from '../../src/lib/openf1';

describe('localDate', () => {
  it('uses the track time zone, not UTC', () => {
    // Las Vegas 2024: 22:00 local on the 23rd is 06:00 UTC on the 24th.
    expect(localDate({ date_start: '2024-11-24T06:00:00+00:00', gmt_offset: '-08:00:00' })).toBe('2024-11-23');
    expect(localDate({ date_start: '2024-10-20T19:00:00+00:00', gmt_offset: '-05:00:00' })).toBe('2024-10-20');
    expect(localDate({ date_start: '2024-12-08T13:00:00+00:00', gmt_offset: '04:00:00' })).toBe('2024-12-08');
  });
});

describe('matchRace', () => {
  const races = [{ raceId: 1, date: '2024-11-23' }, { raceId: 2, date: '2024-12-08' }];
  it('finds our race by local date', () => {
    expect(matchRace({ date_start: '2024-11-24T06:00:00+00:00', gmt_offset: '-08:00:00' }, races)).toBe(1);
  });
  it('accepts a race dated a day later, as races.csv does for Las Vegas 2025', () => {
    expect(matchRace({ date_start: '2024-11-23T04:00:00+00:00', gmt_offset: '-08:00:00' }, [{ raceId: 3, date: '2024-11-23' }])).toBe(3);
    expect(matchRace({ date_start: '2024-11-22T04:00:00+00:00', gmt_offset: '-08:00:00' }, [{ raceId: 3, date: '2024-11-22' }, { raceId: 4, date: '2024-11-21' }])).toBe(4);
  });
  it('returns null when we have no race within a day', () => {
    expect(matchRace({ date_start: '2024-12-01T16:00:00+00:00', gmt_offset: '03:00:00' }, races)).toBeNull();
  });
});

describe('matchRaceStops', () => {
  const ours = [{ driverId: 830, code: 'VER' }, { driverId: 1, code: 'HAM' }];
  const drivers = [{ driver_number: 1, name_acronym: 'VER' }, { driver_number: 44, name_acronym: 'HAM' }, { driver_number: 99, name_acronym: 'XXX' }];
  it('maps car numbers to our drivers via the acronym and keeps stops with a stationary time', () => {
    const { rows, unmatched } = matchRaceStops(7, ours, drivers, [
      { driver_number: 1, lap_number: 20, stop_duration: 2.4 },
      { driver_number: 44, lap_number: 22, stop_duration: 3.05 },
      { driver_number: 44, lap_number: 40, stop_duration: null },
    ]);
    expect(rows).toEqual([
      { raceId: 7, driverId: 830, lap: 20, milliseconds: 2400 },
      { raceId: 7, driverId: 1, lap: 22, milliseconds: 3050 },
    ]);
    expect(unmatched).toBe(0);
  });
  it('counts stops it cannot match to one of our drivers', () => {
    const { rows, unmatched } = matchRaceStops(7, ours, drivers, [
      { driver_number: 99, lap_number: 5, stop_duration: 2.5 },
      { driver_number: 12, lap_number: 5, stop_duration: 2.5 },
    ]);
    expect(rows).toEqual([]);
    expect(unmatched).toBe(2);
  });
});

describe('toCsv', () => {
  it('writes a header and one line per stop', () => {
    expect(toCsv([{ raceId: 7, driverId: 1, lap: 22, milliseconds: 3050 }])).toBe('raceId,driverId,lap,milliseconds\n7,1,22,3050\n');
  });
});
