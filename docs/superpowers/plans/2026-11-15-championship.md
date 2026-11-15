# Championship Chart Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A `/championship` page showing each driver's or constructor's running points total over a season's full calendar, with chips to switch entries on and off.

**Architecture:** At build time, `scripts/build-data.ts` turns the standings CSVs into one JSON file per season (`public/data/championship/{year}.json`) plus a season list. The page fetches these, keeps season / mode / selection in the URL, and renders a D3 line chart whose y-axis fits the visible lines. Pure helpers (selection parsing, defaults, y extent) are unit tested; the page is covered by Playwright.

**Tech Stack:** Astro 7, D3 7, TypeScript, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-15-championship-design.md`

## Global Constraints

- Seasons 1950–2026 for drivers; constructors only from 1958 (`constructor_standings.csv` starts there).
- x-axis = every round in `races.csv` for the season, including rounds not run yet (no standings rows). 2026: 23 rounds, 20 run.
- Points come from the official standings as they are (sprints included, pre-1991 dropped scores included). Show half points as-is (`395.5`).
- Top 3 by latest standings are on by default.
- Second driver of a team gets a dashed line (`stroke-dasharray: 6 4`, as in `src/charts/lapTimes.ts`).
- Team colours via `assignTeamColors` from `src/lib/teamColors.ts`, one assignment per season.
- Browser code (`src/charts/*`, page scripts) must not import `src/lib/csv.ts` (enforced by `tests/unit/clientImports.test.ts`).
- Chips reuse the `.chips` / `.chip` / `.swatch` styles in `src/styles/chart.css` and the `aria-pressed` pattern from `src/pages/lap-times.astro`.

## Review Focus

1. **Constructors asked for in a pre-1958 season** (`?season=1955&mode=constructors`): falls back to drivers, and the toggle's Constructors option is disabled. Test in Task 2.
2. **Every chip switched off:** the chart shows "Pick one or more drivers." (or "teams.") instead of empty axes. Test in Task 4.
3. **Switching season or mode:** refs that exist in the new season/mode are kept, otherwise the default top 3. Test in Task 2.
4. **Unknown or wrong-mode refs in the URL** (`show=nobody,hamilton`): dropped silently; if none remain, default top 3. Test in Task 2.
5. **End labels of entries on (nearly) equal points** (e.g. two midfield drivers on 0): labels are pushed apart instead of drawn on top of each other. Test in Task 3.

---

### Task 1: Build championship data files

**Files:**
- Create: `src/lib/championship.ts`
- Modify: `src/lib/types.ts` (add types), `src/lib/raceData.ts:7-11` (add `driver_standings`, `constructor_standings` to `Tables` and `loadTables`), `scripts/build-data.ts` (write files), `src/lib/data.ts` (fetchers)
- Test: `tests/unit/championship.test.ts`

**Interfaces:**
- Produces (in `types.ts`):
  ```ts
  export type ChampRound = { round: number; raceId: number; name: string; date: string; done: boolean };
  export type ChampEntry = {
    ref: string;            // driverRef or constructorRef: stable, used in the URL
    label: string;          // driver code (driverCode() for drivers without one) or team name
    name: string;           // full driver name or team name
    constructorRef: string; // team at the entry's latest race (for colour); own ref for constructors
    team: string;
    dashed: boolean;        // second driver of that team in standings order; always false for constructors
    points: (number | null)[];    // one per round; null for rounds not run; 0 for run rounds before the entry's first standings row
    positions: (number | null)[]; // same indexing; null where points is null or no standings row
  };
  export type ChampionshipFile = { year: number; rounds: ChampRound[]; drivers: ChampEntry[]; constructors: ChampEntry[] | null };
  export type ChampionshipIndex = { seasons: { year: number; hasConstructors: boolean }[] };
  ```
  Entries are sorted by position at the last done round.
- Produces (in `championship.ts`): `buildChampionshipFiles(t: Tables): ChampionshipFile[]` and `buildChampionshipIndex(files: ChampionshipFile[]): ChampionshipIndex`.
- Produces (in `data.ts`): `fetchChampionshipIndex()` → `/data/championship/index.json`, `fetchChampionship(year)` → `/data/championship/{year}.json`.

- [ ] **Step 1: Write the failing tests** (real data, `beforeAll(() => files = buildChampionshipFiles(loadTables()))`, `const f = (y) => files.find((x) => x.year === y)!`)

```ts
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
it('has no constructors before 1958', () => { expect(f(1957).constructors).toBeNull(); expect(f(1958).constructors).not.toBeNull(); });
it('colours a driver by their latest team', () => expect(f(2019).drivers.find((e) => e.ref === 'gasly')!.constructorRef).toBe('toro_rosso'));
it('dashes exactly one driver of a two-driver team', () => {
  const merc = f(2021).drivers.filter((e) => e.constructorRef === 'mercedes');
  expect(merc.map((e) => e.dashed)).toEqual([false, true]);
});
it('points never go down within a season', () => {
  for (const e of f(2021).drivers) { const p = e.points.filter((v): v is number => v != null); expect(p).toEqual([...p].sort((a, b) => a - b)); }
});
it('index flags constructor seasons', () => expect(buildChampionshipIndex(files).seasons.find((s) => s.year === 1957)).toEqual({ year: 1957, hasConstructors: false }));
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/championship.test.ts` — Expected: FAIL (module not found).

- [ ] **Step 3: Implement** `buildChampionshipFiles` / `buildChampionshipIndex` in `src/lib/championship.ts`. Group races by year, sorted by round; a round is `done` when it has driver standings rows. Driver team = constructor from `results.csv` at the driver's last race of the season. Labels use `driverCode(code, surname, taken)` from `raceData.ts` with one `taken` set per season. Add the two tables to `loadTables`.

- [ ] **Step 4: Wire the build.** In `scripts/build-data.ts`, `mkdirSync(join(out, 'championship'))`, write `index.json` and `{year}.json`, and add the season count to the log line. Add the two fetchers to `data.ts`.

- [ ] **Step 5: Run** `npx vitest run && npm run data` — Expected: all tests PASS; `public/data/championship/2026.json` exists.

- [ ] **Step 6: Commit** `git commit -m "feat: build championship standings per season"`

---

### Task 2: Selection from the URL

**Files:**
- Modify: `src/lib/selection.ts`
- Test: `tests/unit/selection.test.ts` (add a `describe('championship selection')`)

**Interfaces:**
- Consumes: `ChampionshipIndex`, `ChampEntry` from Task 1.
- Produces:
  ```ts
  export type ChampMode = 'drivers' | 'constructors';
  export const DEFAULT_SHOWN = 3;
  /** Season (unknown → latest) and mode (unknown, or constructors before 1958 → drivers). */
  export function parseChampionshipSelection(params: URLSearchParams, index: ChampionshipIndex): { season: number; mode: ChampMode; show: string[] };
  /** Keeps refs present in `entries`, in entries order; none left → the first DEFAULT_SHOWN refs. */
  export function pickEntries(refs: string[], entries: ChampEntry[]): string[];
  export function championshipParams(season: number, mode: ChampMode, show: string[]): URLSearchParams; // season, mode, show=ref1,ref2
  ```
  `show` from `parseChampionshipSelection` is the raw comma-split list; the page passes it through `pickEntries` once the season file is loaded (also when switching season or mode).

- [ ] **Step 1: Write the failing tests** with a small synthetic index (`[{year:1957,hasConstructors:false},{year:2021,hasConstructors:true}]`) and synthetic entries (refs `a`..`e`):

```ts
it('falls back to the latest season and drivers', () => expect(parseChampionshipSelection(new URLSearchParams('season=1800&mode=x'), idx)).toEqual({ season: 2021, mode: 'drivers', show: [] }));
it('refuses constructors before 1958', () => expect(parseChampionshipSelection(new URLSearchParams('season=1957&mode=constructors'), idx).mode).toBe('drivers'));
it('reads the shown refs', () => expect(parseChampionshipSelection(new URLSearchParams('season=2021&mode=constructors&show=b,a'), idx)).toEqual({ season: 2021, mode: 'constructors', show: ['b', 'a'] }));
it('keeps known refs in standings order', () => expect(pickEntries(['d', 'nobody', 'b'], entries)).toEqual(['b', 'd']));
it('defaults to the top 3', () => expect(pickEntries(['nobody'], entries)).toEqual(['a', 'b', 'c']));
it('writes the URL', () => expect(championshipParams(2021, 'drivers', ['a', 'b']).toString()).toBe('season=2021&mode=drivers&show=a%2Cb'));
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/selection.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** the three functions in `src/lib/selection.ts`.
- [ ] **Step 4: Run** the same command — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "feat: championship URL selection"`

---

### Task 3: Chart renderer

**Files:**
- Create: `src/charts/championship.ts`
- Test: `tests/unit/championshipChart.test.ts` (pure helpers only; rendering is covered in Task 4)

**Interfaces:**
- Consumes: `ChampionshipFile`, `ChampEntry` (Task 1).
- Produces:
  ```ts
  /** "Monaco Grand Prix" → "Monaco"; names without "Grand Prix" unchanged. */
  export function shortRaceName(name: string): string;
  /** Highest points among the given entries (0 when none). Drives the y domain [0, nice(max)]. */
  export function maxPoints(entries: ChampEntry[]): number;
  /** Label y positions (px) pushed apart to at least `gap`, keeping order; input need not be sorted. */
  export function spreadLabels(ys: number[], gap: number): number[];
  export function renderChampionship(el: HTMLElement, file: ChampionshipFile, entries: ChampEntry[], colors: Map<string, string>): void;
  ```

- [ ] **Step 1: Write the failing tests**

```ts
it('shortens race names', () => { expect(shortRaceName('Abu Dhabi Grand Prix')).toBe('Abu Dhabi'); expect(shortRaceName('Indianapolis 500')).toBe('Indianapolis 500'); });
it('takes the max over visible entries only', () => expect(maxPoints([e([0, 10, null]), e([0, 4, null])])).toBe(10));
it('is 0 for no entries', () => expect(maxPoints([])).toBe(0));
it('pushes equal labels apart', () => { const out = spreadLabels([100, 100, 100], 12); expect(Math.min(...out.slice(1).map((v, i) => Math.abs(v - out[i])))).toBeGreaterThanOrEqual(12); });
it('leaves labels that are far enough apart alone', () => expect(spreadLabels([10, 50], 12)).toEqual([10, 50]));
it('keeps the original order', () => { const out = spreadLabels([50, 10, 50], 12); expect(out[1]).toBeLessThan(out[0]); });
```
(`e(points)` builds a `ChampEntry` with those points.)

- [ ] **Step 2: Run** `npx vitest run tests/unit/championshipChart.test.ts` — Expected: FAIL.

- [ ] **Step 3: Implement the helpers**, then `renderChampionship`, following `renderLapTimes` for sizing, margins and tooltip handling:
  - x: `d3.scalePoint` over all `file.rounds` (run or not), tick labels `shortRaceName`, rotated −45° (bottom margin to fit).
  - y: `d3.scaleLinear([0, maxPoints(entries)]).nice()`, axis label "Points".
  - One `<path class="champ-line">` per entry over its non-null points (`d3.line().defined(v => v != null)`), stroke = `colors.get(entry.constructorRef)`, dashed when `entry.dashed`.
  - End label (`entry.label`, class `champ-label`) at the last non-null point, y positions through `spreadLabels(ys, 12)`.
  - Hover: an overlay snaps to the nearest done round; vertical rule plus tooltip `<b>Round N · {name}</b>` and a table of visible entries sorted by points: label, points, `P{position}`.
  - Show points with `d3.format('~g')`-style output so 395.5 stays 395.5 and 390 shows as 390.

- [ ] **Step 4: Run** `npx vitest run` — Expected: PASS (including `clientImports.test.ts` for the new chart file).
- [ ] **Step 5: Commit** `git commit -m "feat: championship chart renderer"`

---

### Task 4: Page, navigation and end-to-end tests

**Files:**
- Create: `src/pages/championship.astro`, `tests/e2e/championship.spec.ts`
- Modify: `src/layouts/Base.astro:6-11` (add `['/championship', 'Championship']`), `src/pages/index.astro` (add a card: "Championship" — "Points per driver or team through the season, race by race.")

**Interfaces:**
- Consumes: `fetchChampionshipIndex`, `fetchChampionship` (Task 1); `parseChampionshipSelection`, `pickEntries`, `championshipParams`, `ChampMode` (Task 2); `renderChampionship` (Task 3); `assignTeamColors`.

- [ ] **Step 1: Write the failing e2e tests**

```ts
test('shows the 2021 title fight by default', async ({ page }) => {
  await page.goto('/championship?season=2021');
  await expect(page.locator('.champ-line')).toHaveCount(3);
  await expect(page.locator('#entries .chip[aria-pressed="true"]')).toHaveCount(3);
  await expect(page.locator('.champ-label').first()).toHaveText('VER');
});
test('shows the full 2026 calendar', async ({ page }) => {
  await page.goto('/championship?season=2026');
  await expect(page.locator('.x-axis .tick')).toHaveCount(23);
});
test('switching a chip off and on updates chart and URL', async ({ page }) => {
  await page.goto('/championship?season=2021');
  await page.locator('#entries .chip').first().click();
  await expect(page.locator('.champ-line')).toHaveCount(2);
  await expect(page).toHaveURL(/show=hamilton%2Cbottas|show=hamilton,bottas/);
});
test('all chips off shows a hint', async ({ page }) => {
  await page.goto('/championship?season=2021&show=max_verstappen');
  await page.locator('#entries .chip[aria-pressed="true"]').click();
  await expect(page.getByText('Pick one or more drivers.')).toBeVisible();
});
test('constructors toggle', async ({ page }) => {
  await page.goto('/championship?season=2021&mode=constructors');
  await expect(page.locator('.champ-label').first()).toHaveText('Mercedes');
});
test('no constructors before 1958', async ({ page }) => {
  await page.goto('/championship?season=1955&mode=constructors');
  await expect(page.locator('#mode-constructors')).toBeDisabled();
  await expect(page).toHaveURL(/mode=drivers/);
});
```

- [ ] **Step 2: Run** `npm run build && npm run e2e -- tests/e2e/championship.spec.ts` — Expected: FAIL (404).

- [ ] **Step 3: Implement the page** following `src/pages/lap-times.astro`: title/h1 "Championship"; controls `<select id="season">` (newest first) and a two-button toggle `#mode-drivers` / `#mode-constructors` (`aria-pressed`, Constructors disabled when `!hasConstructors`, title "No constructors' championship before 1958"); `<div class="chips" id="entries">`; `<div class="chart" id="chart">`; a muted note: "Official standings after each round, sprint points included. Before 1991 only a driver's best results counted, so a total can stay flat after a points finish." Chips in standings order, label `entry.label`, title `name (team)`. Colours: `assignTeamColors(file.drivers.map((e) => e.constructorRef).concat(file.constructors?.map((e) => e.ref) ?? []))` once per season. Empty selection → `Pick one or more drivers.` / `Pick one or more teams.` On season or mode change, carry the selection with `pickEntries`; `history.replaceState` with `championshipParams` after every change. Redraw on resize like the other pages. Error states use the existing `fail()` pattern ("Couldn't load data for this season.").

- [ ] **Step 4: Add the nav link and home card.**

- [ ] **Step 5: Run** `npx vitest run && npm run build && npm run e2e` — Expected: all PASS, including the existing `home.spec.ts`.

- [ ] **Step 6: Commit** `git commit -m "feat: championship page"`
