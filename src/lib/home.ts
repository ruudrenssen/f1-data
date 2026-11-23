/** Build-time teaser data for the home page: one small file with everything the chapters draw. */
import { aggregateGoats } from './goatsRange';
import { MIN_GRID_RACES } from './gridSlot';
import { seasonPitRows } from './pitStops';
import { progressRows } from './progress';
import { teamColor } from './teamColors';
import type { ChampionshipFile, CircuitsFile, ForecastFile, GoatsFile, GridFile, QualiFile, RaceFile, SeasonFile } from './types';

/** The races the hero alternates between, in order; the first is the no-JS default. */
export const HERO_PICKS: { raceId: number; highlight: [string, string]; line: string; story: string }[] = [
  { raceId: 1073, highlight: ['VER', 'HAM'], line: 'one last lap.', story: 'The race where a title flipped on the final lap.' },
  { raceId: 35, highlight: ['MAS', 'HAM'], line: 'one last corner.', story: 'Massa won the race, Hamilton won the title at the final corner.' },
  { raceId: 1062, highlight: ['OCO', 'HAM'], line: 'one wild Sunday.', story: 'A first-lap pile-up and a first win for Ocon.' },
  { raceId: 847, highlight: ['BUT', 'VET'], line: 'last to first.', story: 'Four hours of rain, and Button from the back to the win on the last lap.' },
];

/** positions[0] = grid slot (pit lane or none → last place), then one per completed lap. color null = faint. */
export type HeroLine = { code: string; color: string | null; positions: number[] };
export type HeroRace = { raceId: number; year: number; name: string; laps: number; cars: number; line: string; story: string; lines: HeroLine[] };

export function heroRaces(races: RaceFile[], picks = HERO_PICKS): HeroRace[] {
  const byId = new Map(races.map((r) => [r.race.raceId, r]));
  const out: HeroRace[] = [];
  for (const pick of picks) {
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

export type TeamBar = { team: string; constructorRef: string; color: string; ms: number };
/** Team names as on the cars: "Haas F1 Team" → "Haas". */
export const shortTeam = (team: string) => team.replace(/ F1 Team$/, '');
const bar = (t: { team: string; constructorRef: string }, ms: number): TeamBar => ({ team: shortTeam(t.team), constructorRef: t.constructorRef, color: teamColor(t.constructorRef), ms });

/** "a second" when the value rounds to 1.0 s, else tenths: 527 → "0.5 s". */
export function headlineSeconds(ms: number): string {
  const s = Math.round(Math.abs(ms) / 100) / 10;
  return s === 1 ? 'a second' : `${s.toFixed(1)} s`;
}

export type ProgressTeaser = { year: number; fromName: string; toName: string; rows: TeamBar[]; gainer: TeamBar; loser: TeamBar };

/** First vs latest race with team pace in the latest season that has two; ms = pace lost per 90 s lap (negative = gained), biggest loss first. */
export function progressTeaser(seasons: SeasonFile[], races: RaceFile[]): ProgressTeaser | null {
  const names = new Map(races.map((r) => [r.race.raceId, r.race.name]));
  for (const s of [...seasons].sort((a, b) => b.year - a.year)) {
    const withPace = s.races.filter((r) => r.teams.some((t) => t.ratio != null));
    if (withPace.length < 2) continue;
    const from = withPace[0];
    const to = withPace.at(-1)!;
    const rows = progressRows(from.teams, to.teams).rows
      .filter((r) => r.gainMs != null)
      .map((r) => bar(r, -Math.round(r.gainMs!)))
      .sort((a, b) => b.ms - a.ms);
    if (rows.length < 2) continue;
    return { year: s.year, fromName: names.get(from.raceId) ?? '', toName: names.get(to.raceId) ?? '', rows, loser: rows[0], gainer: rows.at(-1)! };
  }
  return null;
}

/** Stationary times under this are timing errors, not stops. */
export const MIN_REAL_STOP_MS = 1500;
export type PitTeaser = { fastest: { ms: number; driver: string; race: string; year: number }; year: number; rows: TeamBar[] };

/** Fastest stationary stop in the data, plus each team's typical stop in the last complete season (else the latest with data). */
export function pitTeaser(races: RaceFile[], seasons: SeasonFile[], lastCompleteSeason: number): PitTeaser | null {
  let fastest: PitTeaser['fastest'] | null = null;
  for (const r of races) {
    for (const st of r.stationary) {
      if (st.ms < MIN_REAL_STOP_MS || (fastest && st.ms >= fastest.ms)) continue;
      const d = r.drivers.find((x) => x.driverId === st.driverId);
      if (!d) continue;
      fastest = { ms: st.ms, driver: d.name.split(' ').at(-1)!, race: r.race.name, year: r.race.year };
    }
  }
  if (!fastest) return null;
  const withStops = (s: SeasonFile) => s.races.filter((r) => r.pits.fieldMs != null);
  const season = seasons.find((s) => s.year === lastCompleteSeason && withStops(s).length)
    ?? [...seasons].sort((a, b) => b.year - a.year).find((s) => withStops(s).length);
  if (!season) return null;
  const rows = seasonPitRows(season.races.map((r) => r.pits)).rows.map((r) => bar(r, Math.round(r.ms)));
  return { fastest, year: season.year, rows };
}

export type QualiTeaser = { year: number; best: { code: string; name: string; gapMs: number }; rows: { code: string; color: string; gapMs: number }[] };

/** Latest season with qualifying data in ≥ 2 races: drivers by median gap to the weekend's fastest lap, top 8. */
export function qualiTeaser(files: QualiFile[]): QualiTeaser | null {
  for (const f of [...files].sort((a, b) => b.year - a.year)) {
    const withData = f.races.filter((r) => r.rows.some((x) => x.gapMs != null));
    if (withData.length < 2) continue;
    const ranked = f.drivers.filter((d) => !d.faded && d.gapMs != null).sort((a, b) => a.gapMs! - b.gapMs!);
    if (!ranked.length) continue;
    const name = (code: string) => f.races.flatMap((r) => r.rows).find((x) => x.code === code)?.name ?? code;
    return {
      year: f.year,
      best: { code: ranked[0].label, name: name(ranked[0].label), gapMs: Math.round(ranked[0].gapMs!) },
      rows: ranked.slice(0, 8).map((d) => ({ code: d.label, color: teamColor(d.constructorRef), gapMs: Math.round(d.gapMs!) })),
    };
  }
  return null;
}

export type ForecastTeaser = { year: number; round: number; raceId: number; circuit: string; upcoming: boolean; favourite: { name: string; win: number }; rows: (TeamBar & { lowMs: number; highMs: number })[] };

/** The next unraced round of the latest forecast season, else its last round. ms = expected pace vs the field (negative = faster). */
export function forecastTeaser(files: ForecastFile[]): ForecastTeaser | null {
  const sorted = [...files].sort((a, b) => b.year - a.year);
  const usable = (r: ForecastFile['rounds'][number]) => r.teams.length >= 2;
  // The next unraced round with team pace; early in a season it has none yet, so fall back to the latest forecast that has.
  let f = sorted[0];
  let r = f?.rounds.find((x) => !x.done);
  let upcoming = !!r && usable(r);
  if (!upcoming) {
    r = undefined;
    for (const file of sorted) {
      const last = [...file.rounds].reverse().find((x) => usable(x) && x.done) ?? [...file.rounds].reverse().find(usable);
      if (last) { f = file; r = last; break; }
    }
  }
  if (!f || !r) return null;
  const fav = [...r.drivers].filter((d) => d.chances).sort((a, b) => b.chances!.win - a.chances!.win)[0];
  return {
    year: f.year, round: r.round, raceId: r.raceId, circuit: r.circuit, upcoming,
    favourite: { name: fav?.name ?? '', win: fav?.chances?.win ?? 0 },
    rows: r.teams
      .map((t) => ({ ...bar(t, Math.round(t.formMs + t.nudgeMs)), lowMs: Math.round(t.lowMs), highMs: Math.round(t.highMs) }))
      .sort((a, b) => a.ms - b.ms),
  };
}

export type CircuitTeaser = { anchor: string; partner: { name: string; r: number }; opposite: { name: string; r: number };
  nodes: { ref: string; name: string; family: 'anchor' | 'opposite' }[]; links: { a: string; b: string; r: number }[] };
export const CIRCUIT_ANCHOR = 'monza';
export const MIN_LINK_R = 0.2;

/** Monza's circle in the 2014–2025 similarity: its two closest partners and its opposite, plus each partner's own closest partner. */
export function circuitTeaser(file: CircuitsFile, calendar: Set<string> = new Set()): CircuitTeaser | null {
  const p = file.periods.find((x) => x.id === '2014') ?? file.periods[0];
  const idx = new Map(p.circuits.map((c, i) => [c.ref, i]));
  const a = idx.get(CIRCUIT_ANCHOR);
  if (p == null || a == null) return null;
  const r = (i: number, j: number) => p.r[i][j];
  const partners = (i: number, sign: 1 | -1, skip: Set<number>) => p.circuits.map((_, j) => j)
    .filter((j) => j !== i && !skip.has(j) && (calendar.size === 0 || calendar.has(p.circuits[j].ref)) && r(i, j) != null && sign * r(i, j)! > 0)
    .sort((x, y) => sign * (r(i, y)! - r(i, x)!));
  const pos = partners(a, 1, new Set()).filter((j) => r(a, j)! >= MIN_LINK_R).slice(0, 2);
  const neg = partners(a, -1, new Set(pos))[0];
  if (!pos.length || neg == null) return null;
  const chosen = [a, ...pos, neg];
  const fam = new Map<number, 'anchor' | 'opposite'>(chosen.map((i) => [i, i === neg ? 'opposite' : 'anchor']));
  for (const j of pos) {
    const k = partners(j, 1, new Set(chosen))[0];
    if (k != null && chosen.length < 6 && r(j, k)! >= MIN_LINK_R) { chosen.push(k); fam.set(k, 'anchor'); }
  }
  const k = partners(neg, 1, new Set(chosen))[0];
  if (k != null && chosen.length < 6 && r(neg, k)! >= MIN_LINK_R) { chosen.push(k); fam.set(k, 'opposite'); }
  const links: CircuitTeaser['links'] = [];
  for (let x = 0; x < chosen.length; x++) for (let y = x + 1; y < chosen.length; y++) {
    const v = r(chosen[x], chosen[y]);
    if (v != null && Math.abs(v) >= MIN_LINK_R) links.push({ a: p.circuits[chosen[x]].ref, b: p.circuits[chosen[y]].ref, r: Math.round(v * 100) / 100 });
  }
  const name = (i: number) => p.circuits[i].name;
  return {
    anchor: name(a),
    partner: { name: name(pos[0]), r: Math.round(r(a, pos[0])! * 100) / 100 },
    opposite: { name: name(neg), r: Math.round(r(a, neg)! * 100) / 100 },
    nodes: chosen.map((i) => ({ ref: p.circuits[i].ref, name: name(i), family: fam.get(i)! })),
    links,
  };
}

/** Circuit refs of the latest forecast season's calendar (2014+ circuits only); empty when unknown. */
export function latestCalendar(forecasts: ForecastFile[], circuits: CircuitsFile): Set<string> {
  const refById = new Map(circuits.periods.flatMap((x) => x.circuits).map((c) => [c.circuitId, c.ref]));
  const latest = [...forecasts].sort((a, b) => b.year - a.year)[0];
  return new Set((latest?.rounds ?? []).map((r) => refById.get(r.circuitId)).filter((x): x is string => !!x));
}

export type GridRow = { name: string; pct: number; races: number };
export type GridTeaser = { period: string; rows: GridRow[]; top: GridRow; bottom: GridRow };

/** Pole win % since 2000 for circuits on the latest calendar with enough races: highest, lowest, and three at even steps between. */
export function gridTeaser(file: GridFile, forecasts: ForecastFile[], circuits: CircuitsFile): GridTeaser | null {
  const p = file.periods.find((x) => x.id === '2000');
  if (!p) return null;
  const calendar = latestCalendar(forecasts, circuits);
  const ranked = p.circuits
    .filter((c) => c.races >= MIN_GRID_RACES && (calendar.size === 0 || calendar.has(c.ref)))
    .map((c) => ({ c, pole: c.slots.find((s) => s.slot === 1) }))
    .filter((x) => x.pole && x.pole.starts > 0)
    .map((x) => ({ name: x.c.name, pct: Math.round((100 * x.pole!.wins) / x.pole!.starts), races: x.c.races }))
    .sort((a, b) => b.pct - a.pct || b.races - a.races);
  if (ranked.length < 2) return null;
  const top = ranked[0];
  const bottom = ranked.at(-1)!;
  // Top and bottom are the extremes; the rows between are the circuits closest to even steps of pole win %.
  const between = Math.min(3, ranked.length - 2);
  const step = (top.pct - bottom.pct) / (between + 1);
  const pool = ranked.slice(1, -1);
  const middle: typeof ranked = [];
  for (let k = 1; k <= between; k++) {
    const target = top.pct - k * step;
    let best = -1;
    pool.forEach((c, i) => { if (best < 0 || Math.abs(c.pct - target) < Math.abs(pool[best].pct - target)) best = i; });
    middle.push(pool.splice(best, 1)[0]);
  }
  middle.sort((a, b) => b.pct - a.pct || b.races - a.races);
  return { period: p.id, rows: [top, ...middle, bottom], top, bottom };
}

export type GoatsTeaser = { rows: { name: string; color: string; wins: number }[] };

export function goatsTeaser(file: GoatsFile): GoatsTeaser {
  return { rows: aggregateGoats(file, file.firstYear, file.lastYear).wins.slice(0, 8).map((e) => ({ name: e.name, color: teamColor(e.constructorRef), wins: e.value })) };
}

export type HomeFile = {
  /** Last season in the data (for "Seventy-seven seasons"). */
  lastYear: number;
  hero: HeroRace[]; gap: GapTeaser | null; progress: ProgressTeaser | null; stops: PitTeaser | null; circuits: CircuitTeaser | null;
  champ: ChampTeaser | null; quali: QualiTeaser | null; grid: GridTeaser | null; forecast: ForecastTeaser | null; goats: GoatsTeaser;
};
export const GAP_RACE_ID = 1073;
export const CHAMP_YEAR = 2021;

export function buildHomeFile(input: { races: RaceFile[]; seasons: SeasonFile[]; circuits: CircuitsFile; championships: ChampionshipFile[];
  forecasts: ForecastFile[]; goats: GoatsFile; qualifying: QualiFile[]; grid: GridFile }): HomeFile {
  const gapRace = input.races.find((r) => r.race.raceId === GAP_RACE_ID);
  const champ = input.championships.find((c) => c.year === CHAMP_YEAR);
  let hero = heroRaces(input.races);
  if (!hero.length) {
    // None of the picks are in the data (e.g. another dataset): fall back to the latest race, winner and runner-up lit.
    const last = [...input.races].reverse().find((r) => r.drivers.filter((d) => r.laps[d.driverId]?.length).length >= 2);
    if (last) {
      const [w, s] = last.drivers.filter((d) => last.laps[d.driverId]?.length);
      hero = heroRaces([last], [{ raceId: last.race.raceId, highlight: [w.code, s.code], line: 'Every lap counts.', story: 'The latest race in the data.' }]);
    }
  }
  return {
    lastYear: Math.max(...input.races.map((r) => r.race.year)),
    hero,
    gap: gapRace ? lapGapTeaser(gapRace) : null,
    progress: progressTeaser(input.seasons, input.races),
    stops: pitTeaser(input.races, input.seasons, input.goats.lastCompleteSeason),
    circuits: circuitTeaser(input.circuits, latestCalendar(input.forecasts, input.circuits)),
    champ: champ ? champTeaser(champ) : null,
    quali: qualiTeaser(input.qualifying),
    grid: gridTeaser(input.grid, input.forecasts, input.circuits),
    forecast: forecastTeaser(input.forecasts),
    goats: goatsTeaser(input.goats),
  };
}
