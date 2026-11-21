import { describe, it, expect, beforeAll } from 'vitest';
import { buildChampionshipFiles, buildChampionshipIndex } from '../../src/lib/championship';
import { loadTables } from '../../src/lib/raceData';
import type { ChampionshipFile } from '../../src/lib/types';

describe('championship files from the real data', () => {
  let files: ChampionshipFile[];
  const f = (y: number) => files.find((x) => x.year === y)!;
  beforeAll(() => { files = buildChampionshipFiles(loadTables()); });

  it('covers 1950 to 2026', () => { expect(files[0].year).toBe(1950); expect(files.at(-1)!.year).toBe(2026); });
  it('2021 drivers end with Verstappen 395.5, Hamilton 387.5', () => {
    const d = f(2021).drivers;
    expect(d.slice(0, 2).map((e) => [e.ref, e.points.at(-1), e.positions.at(-1)])).toEqual([['max_verstappen', 395.5, 1], ['hamilton', 387.5, 2]]);
  });
  it('2021 constructors end with Mercedes 613.5', () => {
    const m = f(2021).constructors![0];
    expect(m).toMatchObject({ ref: 'mercedes', constructorRef: 'mercedes', dashed: false });
    expect(m.points.at(-1)).toBe(613.5);
  });
  it('2026 has the full calendar with unrun rounds empty', () => {
    const s = f(2026);
    expect(s.rounds).toHaveLength(23);
    expect(s.rounds.filter((r) => r.done)).toHaveLength(20);
    expect(s.drivers[0].points.slice(20)).toEqual([null, null, null]);
    expect(s.drivers[0].points[19]).toBe(390);
  });
  it('2021 drivers decided at the last round (Abu Dhabi)', () => expect(f(2021).decided.drivers).toEqual({ round: 21, ref: 'max_verstappen' }));
  it('2014 double points: decided at Abu Dhabi, not before', () => expect(f(2014).decided.drivers).toEqual({ round: 18, ref: 'hamilton' }));
  it('2020 Hamilton decided in Turkey', () => expect(f(2020).decided.drivers).toEqual({ round: 13, ref: 'hamilton' }));
  it('2023 Verstappen decided in Qatar', () => expect(f(2023).decided.drivers).toEqual({ round: 16, ref: 'max_verstappen' }));
  it('2023 Red Bull constructors decided in Japan', () => expect(f(2023).decided.constructors).toEqual({ round: 15, ref: 'red_bull' }));
  it('2026 drivers already decided in Mexico City', () => expect(f(2026).decided.drivers).toEqual({ round: 18, ref: 'antonelli' }));
  it('2007 constructors decided in Belgium despite McLaren keeping points after exclusion', () => expect(f(2007).decided.constructors).toEqual({ round: 13, ref: 'ferrari' }));
  it('no marker before 1991', () => expect(f(1990).decided).toEqual({ drivers: null, constructors: null }));
  it('has no constructors before 1958', () => { expect(f(1957).constructors).toBeNull(); expect(f(1958).constructors).not.toBeNull(); });
  it('colours a driver by their latest team', () => expect(f(2019).drivers.find((e) => e.ref === 'gasly')!.constructorRef).toBe('toro_rosso'));
  it('dashes exactly one driver of a two-driver team', () => {
    const merc = f(2021).drivers.filter((e) => e.constructorRef === 'mercedes');
    expect(merc.map((e) => e.dashed)).toEqual([false, true]);
  });
  it('points never go down within a season', () => {
    for (const e of f(2021).drivers) { const p = e.points.filter((v): v is number => v != null); expect(p).toEqual([...p].sort((a, b) => a - b)); }
  });
  it('decodes HTML entities in names', () => {
    const lotus = f(1971).constructors!.find((e) => e.ref.includes('pw') || e.name.includes('Whitney'))!;
    expect(lotus.label).toBe('Lotus-Pratt & Whitney');
  });
  it('index flags constructor seasons', () => expect(buildChampionshipIndex(files).seasons.find((s) => s.year === 1957)).toEqual({ year: 1957, hasConstructors: false }));
});
