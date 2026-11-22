/** Build-time teaser data for the home page: one small file with everything the chapters draw. */
import { teamColor } from './teamColors';
import type { ChampionshipFile, RaceFile } from './types';

/** The races the hero alternates between, in order; the first is the no-JS default. */
export const HERO_PICKS: { raceId: number; highlight: [string, string]; line: string; story: string }[] = [
  { raceId: 1073, highlight: ['VER', 'HAM'], line: 'One last lap.', story: 'the race where a title flipped on the final lap.' },
  { raceId: 35, highlight: ['MAS', 'HAM'], line: 'One last corner.', story: 'Massa won the race, Hamilton won the title at the final corner.' },
  { raceId: 1062, highlight: ['OCO', 'HAM'], line: 'One wild Sunday.', story: 'a first-lap pile-up and a first win for Ocon.' },
  { raceId: 847, highlight: ['BUT', 'VET'], line: 'Last to first.', story: 'four hours of rain, and Button from the back to the win on the last lap.' },
];

/** positions[0] = grid slot (pit lane or none → last place), then one per completed lap. color null = faint. */
export type HeroLine = { code: string; color: string | null; positions: number[] };
export type HeroRace = { raceId: number; year: number; name: string; laps: number; cars: number; line: string; story: string; lines: HeroLine[] };

export function heroRaces(races: RaceFile[]): HeroRace[] {
  const byId = new Map(races.map((r) => [r.race.raceId, r]));
  const out: HeroRace[] = [];
  for (const pick of HERO_PICKS) {
    const race = byId.get(pick.raceId);
    if (!race) continue;
    const runners = race.drivers.filter((d) => race.laps[d.driverId]?.length);
    const hi = pick.highlight.map((c) => runners.find((d) => d.code === c));
    if (hi.some((d) => !d)) continue;
    const cars = runners.length;
    const line = (d: (typeof runners)[number], color: string | null): HeroLine => ({
      code: d.code,
      color,
      positions: [d.grid > 0 ? Math.min(d.grid, cars) : cars, ...race.laps[d.driverId].map((l) => Math.min(l.position || cars, cars))],
    });
    const hiIds = new Set(hi.map((d) => d!.driverId));
    out.push({
      raceId: race.race.raceId, year: race.race.year, name: race.race.name, cars, line: pick.line, story: pick.story,
      laps: Math.max(...runners.map((d) => race.laps[d.driverId].length)),
      lines: [
        ...runners.filter((d) => !hiIds.has(d.driverId)).map((d) => line(d, null)),
        ...[...hi].reverse().map((d) => line(d!, teamColor(d!.constructorRef))),
      ],
    });
  }
  return out;
}

export type GapLine = { code: string; color: string; gapsS: number[]; finalGapS: number };
/** Winner first, runner-up second; each gap is to whoever led that lap, in seconds. */
export type GapTeaser = { raceId: number; laps: number; maxGapS: number; lines: GapLine[] };

const r2 = (n: number) => Math.round(n * 100) / 100;

export function lapGapTeaser(race: RaceFile): GapTeaser {
  const runners = race.drivers.filter((d) => race.laps[d.driverId]?.length);
  const pair = runners.slice(0, 2);
  const laps = Math.max(...pair.map((d) => race.laps[d.driverId].length));
  const cum = new Map<number, number[]>();
  for (const d of runners) {
    let t = 0;
    cum.set(d.driverId, race.laps[d.driverId].map((l) => (t += l.ms)));
  }
  const lines = pair.map((d) => {
    const own = cum.get(d.driverId)!;
    const gapsS = own.map((t, i) => {
      let lead = t;
      for (const c of cum.values()) if (c.length > i && c[i] < lead) lead = c[i];
      return r2((t - lead) / 1000);
    });
    return { code: d.code, color: teamColor(d.constructorRef), gapsS, finalGapS: gapsS.at(-1) ?? 0 };
  });
  return { raceId: race.race.raceId, laps, maxGapS: Math.max(0, ...lines.flatMap((l) => l.gapsS)), lines };
}

export type ChampLine = { code: string; name: string; color: string; points: number[] };
export type ChampTeaser = { year: number; rounds: number; first: ChampLine; second: ChampLine };

/** Top two drivers of the final standings, points after each run round. */
export function champTeaser(file: ChampionshipFile): ChampTeaser {
  const last = (p: (number | null)[]) => p.filter((x): x is number => x != null).at(-1) ?? 0;
  const [a, b] = [...file.drivers].sort((x, y) => last(y.points) - last(x.points));
  const line = (e: typeof a): ChampLine => ({ code: e.label, name: e.name, color: teamColor(e.constructorRef), points: e.points.filter((x): x is number => x != null) });
  const first = line(a);
  return { year: file.year, rounds: first.points.length, first, second: line(b) };
}
