export type LapRange = { from: number; to: number };
export type Lap = { lap: number; ms: number; position: number };
export type Driver = { driverId: number; code: string; name: string; constructorId: number; constructorRef: string; team: string; hasLaps: boolean;
  /** Starting grid slot from results; 0 = pit lane start or none. */ grid: number;
  /** Took the start: has laps, or retired on lap 1 (positionText R). */ started: boolean };
export type PitStop = { driverId: number; stop: number; lap: number; durationMs: number | null };
export type StationaryStop = { driverId: number; lap: number; ms: number };
export type Retirement = { driverId: number; lap: number; status: string };
export type RaceMeta = { raceId: number; year: number; round: number; name: string; date: string };
export type RaceFile = { race: RaceMeta; drivers: Driver[]; laps: Record<string, Lap[]>; pits: PitStop[]; stationary: StationaryStop[]; retirements: Retirement[]; neutralised: LapRange[] };
export type TeamRatio = { constructorId: number; constructorRef: string; team: string; ratio: number | null };
export type SeasonFile = { year: number; races: { raceId: number; teams: TeamRatio[]; pits: RacePits }[] };
export type IndexFile = { seasons: { year: number; /** Races with OpenF1 stationary pit stop times. */ stationaryRaceIds: number[]; races: RaceMeta[] }[] };
export type TeamPit = { constructorId: number; constructorRef: string; team: string; medianMs: number | null; stops: number };
export type RacePits = { fieldMs: number | null; teams: TeamPit[] };
export type CircuitInfo = { circuitId: number; ref: string; name: string; races: number };
export type PeriodData = { id: string; label: string; from: number; to: number; circuits: CircuitInfo[]; order: number[]; r: (number | null)[][]; n: number[][] };
export type CircuitsFile = { periods: PeriodData[] };
export type ChampRound = { round: number; raceId: number; name: string; date: string; done: boolean };
export type ChampEntry = {
  /** driverRef or constructorRef: stable, used in the URL. */
  ref: string;
  /** Driver code, or team name for constructors. */
  label: string;
  name: string;
  /** Team at the entry's latest race (for colour); the entry's own ref for constructors. */
  constructorRef: string;
  team: string;
  /** Second driver of the team in standings order; always false for constructors. */
  dashed: boolean;
  /** One per round: null for rounds not run, 0 for run rounds before the entry's first standings row. */
  points: (number | null)[];
  positions: (number | null)[];
};
/** The round (index into `rounds`) after which the title could no longer be lost, and the champion's entry ref. */
export type ChampDecided = { round: number; ref: string };
export type ChampionshipFile = { year: number; rounds: ChampRound[]; drivers: ChampEntry[]; constructors: ChampEntry[] | null;
  /** From 1991 on; null before, or while the title is open. */
  decided: { drivers: ChampDecided | null; constructors: ChampDecided | null } };
export type ChampionshipIndex = { seasons: { year: number; hasConstructors: boolean }[] };
export type ForecastTeam = { constructorId: number; constructorRef: string; team: string;
  formMs: number; nudgeMs: number; lowMs: number; highMs: number; actualMs: number | null };
export type ForecastDriver = { driverId: number; code: string; name: string; constructorId: number; constructorRef: string; dashed: boolean;
  /** 1-based forecast position. */
  predicted: number;
  /** positionOrder in the result; null for upcoming GPs or drivers not in the result. */
  actual: number | null;
  /** The actual result was a retirement. */
  retired: boolean;
  /** null when the team has no forecast. */
  chances: { win: number; podium: number; points: number } | null };
export type ForecastRound = { raceId: number; round: number; name: string; date: string; circuitId: number; circuit: string;
  done: boolean;
  /** Earlier races used; fewer than 3 → teams and drivers are empty. */
  basedOn: number;
  similar: { name: string; r: number }[];
  /** Fastest first (formMs + nudgeMs). */
  teams: ForecastTeam[];
  /** In predicted order. */
  drivers: ForecastDriver[] };
export type ForecastAccuracy = { races: number; teamErrorMs: number | null; baselineErrorMs: number | null; winnersRight: number };
export type ForecastFile = { year: number; rounds: ForecastRound[]; accuracy: ForecastAccuracy };
export type ForecastIndex = { seasons: number[] };
export type QualiSession = 1 | 2 | 3;
export type QualiRow = { driverId: number; code: string; name: string; constructorRef: string; team: string;
  /** Official qualifying position; null for a driver with a result but no qualifying row. */
  position: number | null;
  /** Q1, Q2, Q3 in ms. */
  times: [number | null, number | null, number | null];
  bestMs: number | null;
  /** Best lap minus the fastest lap anyone set in this qualifying (any session); never negative. */
  gapMs: number | null;
  lastSession: QualiSession | null;
  /** Set when lastSession doesn't match the row's place relative to the cuts (deleted times, exclusions). */
  tag: QualiSession | null;
  finish: number | null;
  /** Result status; null when the race has no result yet. */
  status: string | null;
  /** Qualifying position minus finishing position, classified finishers only. */
  gained: number | null };
/** cuts: positions after which a session cut the field (e.g. [10, 15]); empty before 2006. */
export type QualiRace = { raceId: number; round: number; name: string; date: string; cuts: number[]; rows: QualiRow[] };
export type QualiEntry = { ref: string; label: string; constructorRef: string; races: number;
  /** Median gap to the fastest lap, ms on a 90 s lap. */
  gapMs: number | null; bestGapMs: number | null; worstGapMs: number | null;
  finishes: number; gainedAvg: number | null; gainedTotal: number;
  /** In fewer than a third of the season's races, or the season is thin. */
  faded: boolean };
/** thin: fewer than half of the season's races have qualifying data. */
export type QualiFile = { year: number; totalRaces: number; thin: boolean; races: QualiRace[]; drivers: QualiEntry[]; teams: QualiEntry[] };
export type QualiIndex = { seasons: { year: number; races: number; totalRaces: number }[] };

/** One row of an all-time leaderboard. For a team, `ref` and `constructorRef` are both its constructorRef and `starts` counts races entered. */
export type GoatEntry = { ref: string; name: string; constructorRef: string; value: number; rank: number; firstYear: number; lastYear: number; starts: number;
  /** Win percentage board only: wins behind the percentage in `value`. */
  wins?: number };
/** [driver index, starts (distinct races), wins, poles, DNFs, title 0|1, [team index, starts][] (for the favourite team only)] for one season. */
export type GoatsDriverSeason = [driver: number, starts: number, wins: number, poles: number, dnfs: number, title: 0 | 1, teamStarts: [team: number, starts: number][]];
/** [team index, races entered, title 0|1] for one season. */
export type GoatsTeamSeason = [team: number, races: number, title: 0 | 1];
export type GoatsFile = { firstYear: number; lastYear: number; lastCompleteSeason: number; drivers: { ref: string; name: string }[]; teams: { ref: string; name: string }[];
  seasons: { year: number; drivers: GoatsDriverSeason[]; teams: GoatsTeamSeason[] }[] };
export type GoatBoards = { wins: GoatEntry[]; winPct: GoatEntry[]; poles: GoatEntry[]; dnfs: GoatEntry[]; driverTitles: GoatEntry[]; teamTitles: GoatEntry[] };

export type SlotCounts = { slot: number; starts: number; wins: number; podiums: number };
/** driver = "Forename Surname"; race = the GP name that year ("Monaco Grand Prix"). */
export type GridWinner = { slot: number; year: number; driver: string; race: string };
export type GridCircuit = { ref: string; name: string; races: number; slots: SlotCounts[]; furthestWinner: GridWinner | null };
export type GridPeriod = { id: string; label: string; from: number; races: number; overall: SlotCounts[]; circuits: GridCircuit[] };
export type GridFile = { periods: GridPeriod[] };
