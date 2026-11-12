# F1 Data Visualisations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An Astro site with two D3 charts (lap times per race, team pace progression between two races) built from `./csv`.

**Architecture:** A Node build script converts the CSVs into small JSON files in `public/data/` using pure, unit-tested functions in `src/lib/`. Two static Astro pages read the selection from the URL, fetch the JSON they need and render with D3.

**Tech Stack:** Astro, TypeScript, D3 (`d3`, `d3-dsv`), `tsx` (runs the build script), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-12-f1-visualisations-design.md`

## Global Constraints

- CSVs in `csv/` are never modified. `\N` means null.
- Generated data lives in `public/data/` and is git-ignored. `predev` and `prebuild` regenerate it.
- No UI framework; pages are `.astro` with a client `<script>` in TypeScript.
- Neutralised threshold: lap field median > **1.15 ×** race baseline. Driver outlier threshold: **1.07 ×** driver median. Reference lap: **90 000 ms**. These live as named constants in their modules.
- Clean laps exclude: lap 1, neutralised laps, the first lap after each neutralised range, pit-in lap, pit-out lap, then laps > 107% of the driver's median.
- `gainMs = (ratioFrom − ratioTo) × 90000`; positive means gained.
- Retirement = status not `Finished` and not matching `^\+\d+ Laps?$`.
- Lap chart y-axis cap: 110% of the field median lap; slower laps pinned to the top with ▲.
- Marker labels are hover-only when more than 4 drivers are selected.
- Commits end with the session's Co-Authored-By / Claude-Session lines.

## Review Focus

- **Races before 1994 have lap data but no pit stops.** The lap chart renders with no pit markers, and the pit-in/out filter is a no-op. (Task 4 test, Task 7 test)
- **Old drivers have a null `code`.** Use the first three letters of the surname, uppercased, and keep it unique within the race by appending a digit. (Task 5 test)
- **A driver in `results` with zero laps (DNS/DNQ).** The chip shows as disabled, nothing is drawn, and nothing crashes. (Task 5 test, Task 7)
- **`from` and `to` are the same race, or a team has `ratio: null` in either.** Equal races give 0 ms for every team; null shows "no data". (Task 6 test)
- **The URL names unknown races or driver codes.** Unknown codes are dropped, and an unknown race falls back to the latest race with data. (Task 7/8 `parseSelection` tests)

---

## File Structure

```
scripts/build-data.ts        # orchestrates CSV → JSON, no logic of its own
src/lib/types.ts             # shared JSON shapes
src/lib/csv.ts               # load + null-convert CSVs
src/lib/stats.ts             # median
src/lib/neutralised.ts       # safety car detection
src/lib/pace.ts              # clean laps + team ratios
src/lib/raceData.ts          # builds RaceFile / SeasonFile / IndexFile from tables
src/lib/teamColors.ts        # constructorRef → hex
src/lib/selection.ts         # URL param parsing / fallback for both pages
src/lib/progress.ts          # gainMs rows for the team chart
src/charts/lapTimes.ts       # D3 render
src/charts/teamProgress.ts   # D3 render
src/layouts/Base.astro
src/pages/index.astro, lap-times.astro, team-progress.astro
tests/unit/*.test.ts, tests/e2e/*.spec.ts, tests/fixtures/
```

## Shared types (`src/lib/types.ts`, created in Task 2)

```ts
export type LapRange = { from: number; to: number };
export type Lap = { lap: number; ms: number; position: number };
export type Driver = { driverId: number; code: string; name: string; constructorId: number; constructorRef: string; team: string; hasLaps: boolean };
export type PitStop = { driverId: number; stop: number; lap: number; durationMs: number | null };
export type Retirement = { driverId: number; lap: number; status: string };
export type RaceMeta = { raceId: number; year: number; round: number; name: string; date: string };
export type RaceFile = { race: RaceMeta; drivers: Driver[]; laps: Record<string, Lap[]>; pits: PitStop[]; retirements: Retirement[]; neutralised: LapRange[] };
export type TeamRatio = { constructorId: number; constructorRef: string; team: string; ratio: number | null };
export type SeasonFile = { year: number; races: { raceId: number; teams: TeamRatio[] }[] };
export type IndexFile = { seasons: { year: number; races: RaceMeta[] }[] };
```

---

### Task 1: Scaffold the Astro project

**Files:**
- Create: `package.json`, `astro.config.mjs`, `tsconfig.json`, `vitest.config.ts`, `playwright.config.ts`, `src/layouts/Base.astro`, `src/pages/index.astro`
- Modify: `.gitignore` (already has `node_modules/ dist/ .astro/ public/data/ .DS_Store`)

- [ ] **Step 1:** `npm create astro@latest . -- --template minimal --typescript strict --no-git --install`, then `npm i d3 d3-dsv` and `npm i -D @types/d3 @types/d3-dsv tsx vitest @playwright/test`.
- [ ] **Step 2:** Scripts in `package.json`: `"data": "tsx scripts/build-data.ts"`, `"predev": "npm run data"`, `"prebuild": "npm run data"`, `"test": "vitest run"`, `"e2e": "playwright test --trace off"`. Until Task 5, `scripts/build-data.ts` is a stub that just logs.
- [ ] **Step 3:** `Base.astro` takes `title` and renders a nav with links to `/`, `/lap-times`, `/team-progress`. `index.astro` has a one-paragraph intro and two cards linking to the charts.
- [ ] **Step 4:** Playwright config uses `webServer: npm run build && npm run preview`. Test `tests/e2e/home.spec.ts` checks that `/` has links named "Lap times" and "Team progression".
- [ ] **Step 5:** Run `npm run build && npm run e2e`. Expected: build OK, 1 test passes.
- [ ] **Step 6:** Commit with the message `chore: scaffold Astro site`.

### Task 2: CSV loading and stats helpers

**Files:** Create `src/lib/types.ts`, `src/lib/csv.ts`, `src/lib/stats.ts`, and `tests/unit/csv.test.ts`, `tests/unit/stats.test.ts`

**Interfaces:**
- Produces: `loadTable(name: string, dir = 'csv'): Record<string, string | null>[]` (sync; `\N` → `null`), `num(v: string | null): number | null`, `median(xs: number[]): number | null` (null for empty; mean of the two middle values for an even count).

- [ ] **Step 1:** Write tests. `median([3,1,2]) === 2`, `median([1,2,3,4]) === 2.5`, `median([]) === null`. `loadTable('status')` includes `{statusId:'1', status:'Finished'}`. A fixture CSV in `tests/fixtures/` with `\N` yields `null`.
- [ ] **Step 2:** Run `npx vitest run tests/unit`. Expected: FAIL.
- [ ] **Step 3:** Implement using `csvParse` from `d3-dsv` and `fs.readFileSync`.
- [ ] **Step 4:** Run again. Expected: PASS.
- [ ] **Step 5:** Commit with the message `feat: csv loader and median`.

### Task 3: Safety car detection

**Files:** Create `src/lib/neutralised.ts`, `tests/unit/neutralised.test.ts`

**Interfaces:**
- Consumes: `median`.
- Produces: `NEUTRALISED_THRESHOLD = 1.15`, `detectNeutralised(lapsByDriver: Record<string, Lap[]>): LapRange[]`, `isNeutralised(lap: number, ranges: LapRange[]): boolean`.

Algorithm: compute the per-lap field median; baseline = median of those per-lap medians; flag laps > 1 whose median exceeds the threshold × baseline; merge consecutive flagged laps into ranges.

- [ ] **Step 1:** Write tests.
  - In a synthetic 10-lap race at 90 000 ms with laps 4–5 at 120 000 ms, the result is `[{from:4,to:5}]`.
  - A slow lap 1 alone gives `[]`.
  - One driver slow on lap 6 (the field median is unaffected) gives `[]`.
  - With the real data for 2021 Abu Dhabi (look up the raceId from `races.csv` by year and name), the result contains `{from:53,to:56}` and a range that includes lap 36.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit with the message `feat: infer neutralised laps`.

### Task 4: Clean laps and team pace ratios

**Files:** Create `src/lib/pace.ts`, `tests/unit/pace.test.ts`

**Interfaces:**
- Consumes: `median`, `isNeutralised`, the types.
- Produces: `DRIVER_OUTLIER = 1.07`, `cleanLaps(laps: Lap[], pitLaps: number[], neutralised: LapRange[]): Lap[]`, `teamRatios(race: Pick<RaceFile,'drivers'|'laps'|'pits'|'neutralised'>): TeamRatio[]`.

`teamRatios`: pool clean laps per constructor, take each team's median ÷ the median of all clean laps. A team with no clean laps gets `null`. The field median uses every driver's clean laps.

- [ ] **Step 1:** Write the `cleanLaps` tests, with an exact expected lap number list for each:
  - Lap 1 is removed.
  - With a pit on lap 10, laps 10 and 11 are removed.
  - With a neutralised range of 4–5, laps 4, 5 and 6 are removed.
  - A lap at 108% of the driver's median is removed, and one at 106% is kept.
  - With no pits (the pre-1994 case), only the other rules apply.
- [ ] **Step 2:** Write the `teamRatios` tests. In a two-team synthetic race where team A's laps are 1% faster than team B's, A's ratio is below 1 and B's above, and `(B−A) ≈ 0.01` within 1e-4. A team whose drivers have only lap 1 gets `ratio: null`.
- [ ] **Step 3:** Run the tests. Expected: FAIL.
- [ ] **Step 4:** Implement.
- [ ] **Step 5:** Run the tests. Expected: PASS.
- [ ] **Step 6:** Commit with the message `feat: clean laps and team pace ratio`.

### Task 5: Build race, season and index JSON

**Files:** Create `src/lib/raceData.ts`, `tests/unit/raceData.test.ts`, and replace the stub in `scripts/build-data.ts`

**Interfaces:**
- Consumes: `loadTable`, `num`, `detectNeutralised`, `teamRatios`.
- Produces: `isRetirement(status: string): boolean`, `driverCode(code: string | null, surname: string, taken: Set<string>): string`, `buildRaceFiles(tables: Tables): RaceFile[]`, `buildSeasonFiles(races: RaceFile[]): SeasonFile[]`, `buildIndex(races: RaceFile[]): IndexFile`, where `Tables` holds the loaded `races, results, lap_times, pit_stops, drivers, constructors, status` arrays.

Notes: only races with at least one lap row get a RaceFile. Drivers come from `results`, and `hasLaps` is false when the driver has no lap rows. Retirement lap = `results.laps`. Index seasons and races are sorted ascending.

- [ ] **Step 1:** Write tests.
  - `isRetirement`: `'Finished'` is false, `'+1 Lap'` and `'+3 Laps'` are false, `'Hydraulics'` and `'Accident'` are true.
  - `driverCode(null,'Senna',new Set())` returns `'SEN'`, and with `'SEN'` already taken it returns `'SEN2'`. `driverCode('HAM',...)` returns `'HAM'`.
  - Run `buildRaceFiles` on the real tables and look at 2021 Abu Dhabi. There are 20 drivers, VER's laps have length 58, `pits` is non-empty, a retirement has a non-empty status, and `neutralised` includes 53–56.
  - A DNS driver in any real race has `hasLaps: false`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement `raceData.ts`. Make `build-data.ts` load the tables, call the three builders, and write `public/data/index.json`, `races/{raceId}.json` and `seasons/{year}.json` (recreating the folder fresh each run). Log the counts.
- [ ] **Step 4:** Run `npm test && npm run data`. Expected: the tests pass, and the log reports about 1,000 race files and 45 season files. Spot check that `races/<abu dhabi id>.json` is under 100 KB.
- [ ] **Step 5:** Commit with the message `feat: generate race, season and index JSON`.

### Task 6: Team colours and progression rows

**Files:** Create `src/lib/teamColors.ts`, `src/lib/progress.ts`, `tests/unit/progress.test.ts`

**Interfaces:**
- Produces: `teamColor(constructorRef: string): string`, `FALLBACK_PALETTE: string[]` (fallback is picked by a stable hash of the ref), `REFERENCE_LAP_MS = 90000`, `progressRows(from: TeamRatio[], to: TeamRatio[]): { rows: { constructorId: number; team: string; constructorRef: string; gainMs: number | null }[]; missing: string[] }`. Rows are sorted by gainMs descending, with nulls last. `missing` = teams present in only one of the two races.

- [ ] **Step 1:** Fill `teamColors.ts` with the current-season team colours read off formula1.com's teams page, keyed by Ergast `constructorRef` (e.g. `red_bull`, `mclaren`, `ferrari`, `mercedes`). Note the source URL and date in a comment.
- [ ] **Step 2:** Write tests.
  - Ratio 1.00 → 0.99 gives `gainMs` of 900.
  - Using the same race for both gives 0 for every team.
  - A null ratio on either side gives `gainMs: null`, sorted last.
  - A team only in `to` appears in `missing`.
  - `teamColor('unknown_team')` is stable and comes from `FALLBACK_PALETTE`.
- [ ] **Step 3:** Run the tests, implement, and run them again. Expected: they fail first, then pass.
- [ ] **Step 4:** Commit with the message `feat: team colours and progression rows`.

### Task 7: Lap times page

**Files:** Create `src/lib/selection.ts`, `src/charts/lapTimes.ts`, `src/pages/lap-times.astro`, `tests/unit/selection.test.ts`, `tests/e2e/lap-times.spec.ts`

**Interfaces:**
- Produces: `parseLapSelection(params: URLSearchParams, index: IndexFile): { season: number; raceId: number }` (unknown or missing → the latest race), `pickDrivers(codes: string[], race: RaceFile): number[]` (drops unknown codes and drivers without laps; when empty, defaults to the first two finishers with laps), `renderLapTimes(el: HTMLElement, race: RaceFile, driverIds: number[]): void`.

Chart requirements are in the spec's Lap times section and the Global Constraints. Teammates: the second driver of a constructor (by results order) gets `stroke-dasharray`. Neutralised ranges are `<rect>`s behind the lines, labelled "SC / VSC". Changing a control updates the URL with `history.replaceState` and re-renders. A failed fetch shows "Couldn't load data for this race."

- [ ] **Step 1:** Write the `selection` unit tests:
  - `?season=1900` falls back to the latest race.
  - `?race=<valid id>` keeps it.
  - `pickDrivers(['VER','XXX'])` returns only VER's id.
  - `pickDrivers([])` returns 2 ids.
- [ ] **Step 2:** Run the tests, implement `selection.ts`, and run them again. Expected: they fail first, then pass.
- [ ] **Step 3:** Write the e2e test. On `/lap-times?season=2021&race=<abu dhabi id>&drivers=VER,HAM` there are 2 `path.driver-line` elements, at least 1 `.pit-marker`, at least 1 `rect.neutralised`; with `drivers=RUS` there is exactly 1 `.retire-marker` whose label is non-empty; and the y axis tick labels match `/^\d:\d{2}\.\d{3}$/`. On a 1990 race, the chart renders with 0 `.pit-marker`.
- [ ] **Step 4:** Implement `lapTimes.ts` and the page.
- [ ] **Step 5:** Run `npm run build && npm run e2e`. Expected: PASS.
- [ ] **Step 6:** Commit with the message `feat: lap times chart`.

### Task 8: Team progression page

**Files:** Modify `src/lib/selection.ts` and `tests/unit/selection.test.ts`. Create `src/charts/teamProgress.ts`, `src/pages/team-progress.astro`, `tests/e2e/team-progress.spec.ts`

**Interfaces:**
- Consumes: `progressRows`, `teamColor`, the SeasonFile.
- Produces: `parseProgressSelection(params, index): { season: number; from: number; to: number }` (fallback = the season's last two races with data, or the same race twice if the season has only one), `renderTeamProgress(el: HTMLElement, rows, missing: string[]): void`.

Copy (exact): subtitle "Relative to the field — a team can get faster and still show a loss." Footnote "Laps behind the safety car or VSC are excluded. Wet races can still skew the numbers." Labels are formatted with a sign, e.g. `+312 ms` and `−48 ms`. A null row shows the text "no data" in place of a bar. Teams in `missing` are listed under the chart as "Not in both races: …". A failed fetch shows "Couldn't load data for this season."

- [ ] **Step 1:** Write the `parseProgressSelection` tests: a valid pair is kept, an invalid `from` falls back, and a one-race season gives `from === to`.
- [ ] **Step 2:** Write the e2e test. `/team-progress?season=2024` shows one `.team-bar` or `.no-data` per team (at least 10), the subtitle text is visible, and the first bar's label starts with `+` or is `0 ms`.
- [ ] **Step 3:** Implement, then run `npm test && npm run build && npm run e2e`. Expected: all pass.
- [ ] **Step 4:** Commit with the message `feat: team progression chart`.
