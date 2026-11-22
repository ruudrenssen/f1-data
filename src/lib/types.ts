export type LapRange = { from: number; to: number };
export type Lap = { lap: number; ms: number; position: number };
export type Driver = { driverId: number; code: string; name: string; constructorId: number; constructorRef: string; team: string; hasLaps: boolean };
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
export type ChampionshipFile = { year: number; rounds: ChampRound[]; drivers: ChampEntry[]; constructors: ChampEntry[] | null };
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

/** One row of an all-time leaderboard. For a team, `ref` and `constructorRef` are both its constructorRef and `starts` counts races entered. */
export type GoatEntry = { ref: string; name: string; constructorRef: string; value: number; rank: number; firstYear: number; lastYear: number; starts: number };
export type GoatsFile = { wins: GoatEntry[]; poles: GoatEntry[]; dnfs: GoatEntry[]; driverTitles: GoatEntry[]; teamTitles: GoatEntry[]; lastCompleteSeason: number };
