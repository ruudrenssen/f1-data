import { num } from './csv';
import { shortName } from './circuitSimilarity';
import type { Tables } from './raceData';
import type { GridCircuit, GridFile, GridPeriod, GridWinner, SlotCounts } from './types';

export const MIN_GRID_RACES = 8;
const SLOTS = 10;
const PERIODS = [
  { id: 'all', label: 'All time', from: 1950 },
  { id: '1983', label: 'Since 1983', from: 1983 },
  { id: '2000', label: 'Since 2000', from: 2000 },
  { id: '2014', label: 'Since 2014', from: 2014 },
];

/** Race ids per slot (1..10): a race counts once per slot even with shared drives. */
type Acc = { races: Set<string>; starts: Set<string>[]; wins: Set<string>[]; podiums: Set<string>[]; best: GridWinner | null };
const acc = (): Acc => ({
  races: new Set(),
  starts: Array.from({ length: SLOTS }, () => new Set()),
  wins: Array.from({ length: SLOTS }, () => new Set()),
  podiums: Array.from({ length: SLOTS }, () => new Set()),
  best: null,
});
const counts = (a: Acc): SlotCounts[] =>
  a.starts.map((s, i) => ({ slot: i + 1, starts: s.size, wins: a.wins[i].size, podiums: a.podiums[i].size }));

export function buildGridFile(t: Tables): GridFile {
  const races = new Map(t.races.map((r) => [r.raceId!, { year: num(r.year)!, circuitId: r.circuitId!, name: r.name! }]));
  const circuits = new Map(t.circuits.map((c) => [c.circuitId!, c]));
  const drivers = new Map(t.drivers.map((d) => [d.driverId!, `${d.forename} ${d.surname}`]));

  const periods: GridPeriod[] = PERIODS.map(({ id, label, from }) => {
    const all = acc();
    const per = new Map<string, Acc>();
    for (const r of t.results) {
      const race = races.get(r.raceId!);
      if (!race || race.year < from) continue;
      let a = per.get(race.circuitId);
      if (!a) per.set(race.circuitId, (a = acc()));
      a.races.add(r.raceId!);
      all.races.add(r.raceId!);
      const grid = num(r.grid);
      if (!grid || grid < 1) continue;
      const pos = num(r.positionOrder);
      if (pos === 1 && (!a.best || grid > a.best.slot || (grid === a.best.slot && race.year >= a.best.year)))
        a.best = { slot: grid, year: race.year, driver: drivers.get(r.driverId!) ?? '', race: race.name };
      if (grid > SLOTS) continue;
      for (const x of [a, all]) {
        x.starts[grid - 1].add(r.raceId!);
        if (pos === 1) x.wins[grid - 1].add(r.raceId!);
        if (pos !== null && pos <= 3) x.podiums[grid - 1].add(r.raceId!);
      }
    }
    const list: GridCircuit[] = [...per]
      .filter(([, a]) => a.races.size >= MIN_GRID_RACES)
      .map(([cid, a]) => {
        const c = circuits.get(cid)!;
        return { ref: c.circuitRef!, name: shortName(c.circuitRef!, c.location!), races: a.races.size, slots: counts(a), furthestWinner: a.best };
      })
      .sort((x, y) => x.name.localeCompare(y.name));
    return { id, label, from, races: all.races.size, overall: counts(all), circuits: list };
  });
  return { periods };
}
