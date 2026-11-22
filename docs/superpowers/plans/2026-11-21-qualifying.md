# Qualifying Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A `/qualifying` page with a shared season select and two tabs: Race (one GP's qualifying order, gap to the fastest lap, places gained by the finish) and Season (drivers or teams ranked by gap and by places gained per finish).

**Architecture:** `src/lib/qualifying.ts` turns the CSVs into one JSON file per season at build time (`public/data/qualifying/{year}.json` + `index.json`), like championship and forecast. Two D3 renderers in `src/charts/` draw the tabs; `src/pages/qualifying.astro` wires the controls, the tabs and the URL, following `src/pages/forecast.astro`.

**Tech Stack:** Astro 7, D3 7, TypeScript, Vitest (unit, real CSVs), Playwright (e2e).

**Spec:** `docs/superpowers/specs/2026-11-21-qualifying-design.md`

## Global Constraints

- Gap = driver's best lap from any session − fastest lap anyone set in that qualifying (any session). Never negative.
- Qualifying position = `position` in `qualifying.csv` (official, not recomputed). Places gained = qualifying position − finishing position, classified finishers only (`results.position` not null).
- Race tab shows real seconds; Season tab shows ms on a 90 s reference lap (`fraction × 90000`).
- Season gap value per driver/team = **median** of per-race `best / fastest − 1` (Rudy chose median over average, 2026-11-21: wet sessions put single gaps at 12–15 s).
- Team per-race gap = its faster car. Team places gained = mean over both cars' finishes.
- Faded: entry took part in fewer than a third of the season's races with qualifying data. Thin season: fewer than half of the season's races (in `races.csv`) have qualifying data → everything faded + warning.
- Q1/Q2 dividers only from 2006 on.
- Charts must not value-import Node-only modules (`tests/unit/clientImports.test.ts` enforces this): charts import types only from `src/lib/qualifying.ts`.
- Phone: rows readable at 360 px wide, 44 px controls (`--control-h`), no horizontal page scroll.

## Review Focus

1. A season with one race of data (2001), so Season tab must render faded bars plus the warning, not crash or hide. Test in Task 2 + Task 5.
2. Latest round has qualifying but no result yet (happens after a data refresh): gained column "—", season gained ignores it. Test in Task 1 (synthetic table).
3. Driver with a result but no qualifying row, or a row with no time: listed at the bottom with "no time", no bar, excluded from season gaps. Test in Task 1.
4. Huge single gaps (wet Q1, 10 s+ on 90 s) on the Race tab: axis capped so the field stays readable, overflowing bars marked. Test in Task 3.
5. Fast season/GP switching shows stale data (known issue on other pages): use a load token like `forecast.astro`'s `loading` counter. Covered in Task 5 e2e by switching seasons twice and checking the final heading.

---

### Task 1: Per-race qualifying data

**Files:**
- Modify: `src/lib/format.ts` (move `parseQualiTime` here), `src/lib/circuitSimilarity.ts` (import it from `./format` and re-export, so its test keeps passing), `src/lib/types.ts`
- Create: `src/lib/qualifying.ts`
- Test: `tests/unit/qualifying.test.ts`

**Interfaces:**
- Produces (types in `src/lib/types.ts`):
  ```ts
  export type QualiSession = 1 | 2 | 3;
  export type QualiRow = { driverId: number; code: string; name: string; constructorRef: string; team: string;
    position: number | null;            // null: result but no qualifying row
    times: [number | null, number | null, number | null]; // Q1, Q2, Q3 ms
    bestMs: number | null; gapMs: number | null; lastSession: QualiSession | null;
    tag: QualiSession | null;           // set when lastSession doesn't match the row's place relative to the cuts
    finish: number | null; status: string | null; // status null = race has no result yet
    gained: number | null };
  export type QualiRace = { raceId: number; round: number; name: string; date: string; cuts: number[]; rows: QualiRow[] };
  ```
- Produces (`src/lib/qualifying.ts`): `export function buildQualiRaces(t: Tables): QualiRace[]` (sorted by year, round; only races with qualifying rows).

- [ ] **Step 1: Write the failing tests** (real data via `loadTables()`, plus one synthetic `Tables` built from the real one with the results of a race removed)

```ts
const race = (y: number, name: string) => races.find((r) => r.date.startsWith(String(y)) && r.name.includes(name))!;
it('2025 Abu Dhabi: VER fastest with gap 0, NOR +201 ms, ANT +687 from a Q1 lap', () => {
  const r = race(2025, 'Abu Dhabi');
  expect(r.rows[0]).toMatchObject({ code: 'VER', position: 1, bestMs: 82207, gapMs: 0, lastSession: 3, finish: 1, gained: 0 });
  expect(r.rows.find((x) => x.code === 'NOR')).toMatchObject({ gapMs: 201, finish: 3, gained: -1 });
  expect(r.rows.find((x) => x.code === 'ANT')).toMatchObject({ gapMs: 687, lastSession: 2 });
  expect(r.cuts).toEqual([10, 15]);
});
it('2008 Brazil: Kovalainen Q2 lap is fastest, so pole-sitter Massa shows +62 ms', () => {
  const r = race(2008, 'Brazil');
  expect(r.rows[0]).toMatchObject({ code: 'MAS', gapMs: 62 });
  expect(r.rows.find((x) => x.code === 'KOV')!.gapMs).toBe(0);
  expect(Math.min(...r.rows.map((x) => x.gapMs ?? Infinity))).toBe(0);
});
it('2024 Azerbaijan: GAS at P20 has a Q2 time, so is tagged Q2; cuts stay [10, 15]', () => {
  const r = race(2024, 'Azerbaijan');
  expect(r.rows.at(-1)).toMatchObject({ code: 'GAS', position: 20, lastSession: 2, tag: 2 });
  expect(r.cuts).toEqual([10, 15]);
  expect(r.rows.find((x) => x.code === 'TSU')).toMatchObject({ finish: null, gained: null });
  expect(r.rows.find((x) => x.code === 'TSU')!.status).not.toBeNull();
});
it('no dividers before 2006', () => expect(race(2005, 'Monaco').cuts).toEqual([]));
it('every gap is >= 0', () => expect(races.every((r) => r.rows.every((x) => x.gapMs == null || x.gapMs >= 0))).toBe(true));
it('result without qualifying row is listed last with no time', () => {
  const noRow = races.flatMap((r) => r.rows).filter((x) => x.position === null);
  expect(noRow.length).toBeGreaterThan(0);
  for (const r of races) { const i = r.rows.findIndex((x) => x.bestMs === null); if (i >= 0) expect(r.rows.slice(i).every((x) => x.bestMs === null)).toBe(true); }
});
it('race without results: status and gained are null', () => {
  const t = loadTables(); const id = '1137';
  const r = buildQualiRaces({ ...t, results: t.results.filter((x) => x.raceId !== id) }).find((x) => x.raceId === 1137)!;
  expect(r.rows.every((x) => x.status === null && x.gained === null)).toBe(true);
});
it('has no races 1996–2002 beyond the 34 in the data', () =>
  expect(races.filter((r) => +r.date.slice(0, 4) >= 1996 && +r.date.slice(0, 4) <= 2002)).toHaveLength(34));
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/qualifying.test.ts` — Expected: FAIL (module not found).

- [ ] **Step 3: Implement `buildQualiRaces`**
  - Rows: every qualifying row, plus every result row of that race without a qualifying row (`position: null`). Codes via `driverCode` from `raceData.ts` with a per-race `taken` set (real codes reserved first, as in `buildRaceFiles`). Team from the qualifying row's `constructorId` (result's if no qualifying row).
  - `lastSession` = highest session with a time; `bestMs` = min of the times.
  - Sort: rows with a time by `position`, then rows without a time (by position, then null).
  - `cuts` (year ≥ 2006 only): `[count(lastSession ≥ 3), count(lastSession ≥ 2)]`, dropping zeros and duplicates of the field size. `tag` = `lastSession` when it differs from the session implied by `position` against the cuts (`≤ cuts[0]` → 3, `≤ cuts[1]` → 2, else 1); always null before 2006.
  - `status` from `status.csv` via the result's `statusId`; `finish` = `results.position`; `gained = position − finish` when both are set.

- [ ] **Step 4: Run** the same command — Expected: PASS. Also `npx vitest run tests/unit/circuitSimilarity.test.ts` — PASS.

- [ ] **Step 5: Commit** `feat: per-race qualifying data`

### Task 2: Season aggregates, files and build step

**Files:**
- Modify: `src/lib/qualifying.ts`, `src/lib/types.ts`, `scripts/build-data.ts`, `src/lib/data.ts`
- Test: `tests/unit/qualifying.test.ts`

**Interfaces:**
- Consumes: `buildQualiRaces`, `QualiRace`.
- Produces:
  ```ts
  export type QualiEntry = { ref: string; label: string; constructorRef: string; races: number;
    gapMs: number | null;           // median, ms on a 90 s lap
    bestGapMs: number | null; worstGapMs: number | null;
    finishes: number; gainedAvg: number | null; gainedTotal: number; faded: boolean };
  export type QualiFile = { year: number; totalRaces: number; thin: boolean; races: QualiRace[]; drivers: QualiEntry[]; teams: QualiEntry[] };
  export type QualiIndex = { seasons: { year: number; races: number; totalRaces: number }[] };
  ```
  `export function buildQualifyingFiles(t: Tables): QualiFile[]`, `export function buildQualifyingIndex(files: QualiFile[]): QualiIndex` in `src/lib/qualifying.ts`; `fetchQualifyingIndex()`, `fetchQualifying(year)` in `src/lib/data.ts` (`/data/qualifying/index.json`, `/data/qualifying/{year}.json`).
- Driver `ref` = `driverRef`, `label` = code; team `ref`/`constructorRef` = `constructorRef`, `label` = team name. A driver's `constructorRef` is the team at their latest race. `drivers` and `teams` are sorted by `gapMs` ascending, faded entries after all unfaded ones.

- [ ] **Step 1: Write the failing tests**

```ts
const f = (y: number) => files.find((x) => x.year === y)!;
it('2023 drivers: VER best (0 ms median), LEC 225, ZHO 2091', () => {
  const d = f(2023).drivers;
  expect(d[0]).toMatchObject({ ref: 'max_verstappen', gapMs: 0, races: 22 });
  expect(Math.round(d.find((e) => e.label === 'LEC')!.gapMs!)).toBe(225);
  expect(Math.round(d.find((e) => e.label === 'ZHO')!.gapMs!)).toBe(2091);
});
it('2023 teams: Red Bull first', () => expect(f(2023).teams[0].ref).toBe('red_bull'));
it('2023 PER gained most per finish: +5.0 over 20 finishes, total 100', () =>
  expect(f(2023).drivers.find((e) => e.label === 'PER')).toMatchObject({ gainedAvg: 5, finishes: 20, gainedTotal: 100 }));
it('2023 LAW (5 of 22 races) is faded and after all full-timers', () => {
  const d = f(2023).drivers; const i = d.findIndex((e) => e.label === 'LAW');
  expect(d[i].faded).toBe(true); expect(d.slice(0, i).every((e) => !e.faded)).toBe(true);
});
it('2001 is thin: 1 of 17 races, everything faded', () => {
  expect(f(2001)).toMatchObject({ thin: true, totalRaces: 17 });
  expect(f(2001).races).toHaveLength(1);
  expect(f(2001).drivers.every((e) => e.faded)).toBe(true);
});
it('2026 is not thin: 20 of 23', () => expect(f(2026)).toMatchObject({ thin: false, totalRaces: 23 }));
it('index lists 1994–2026 with race counts', () => {
  const idx = buildQualifyingIndex(files);
  expect(idx.seasons[0].year).toBe(1994); expect(idx.seasons.at(-1)).toEqual({ year: 2026, races: 20, totalRaces: 23 });
});
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/qualifying.test.ts` — Expected: the new tests FAIL.
- [ ] **Step 3: Implement `buildQualifyingFiles`, `buildQualifyingIndex`** (median from `src/lib/stats.ts`; fraction `bestMs / fastest − 1` per race, × 90000). Then add to `scripts/build-data.ts` (`mkdirSync(join(out, 'qualifying'))`, write index + per-year files, add the count to the log line) and the two fetchers to `src/lib/data.ts`.
- [ ] **Step 4: Run** `npx vitest run tests/unit/qualifying.test.ts` and `npm run data` — Expected: PASS, and `public/data/qualifying/2023.json` exists.
- [ ] **Step 5: Commit** `feat: qualifying season files`

### Task 3: URL selection and Race tab chart

**Files:**
- Modify: `src/lib/selection.ts`
- Create: `src/charts/qualiRace.ts`
- Test: `tests/unit/selection.test.ts`, `tests/unit/qualiRace.test.ts` (jsdom, like `championshipChart.test.ts`)

**Interfaces:**
- Produces in `selection.ts`:
  ```ts
  export type QualiTab = 'race' | 'season';
  export type QualiMode = 'drivers' | 'teams';
  export type QualiSelection = { season: number; tab: QualiTab; raceId: number | null; mode: QualiMode };
  export function parseQualifyingSelection(params: URLSearchParams, index: QualiIndex): Omit<QualiSelection, 'raceId'> & { race: number | null };
  export function pickQualiRace(race: number | null, file: Pick<QualiFile, 'races'>): number; // unknown → last race with data
  export function qualifyingParams(sel: QualiSelection): URLSearchParams; // season, tab, race (race tab), mode (season tab)
  ```
- Produces in `src/charts/qualiRace.ts`: `export function renderQualiRace(el: HTMLElement, race: QualiRace, colors: Map<string, string>): void` and `export function formatGained(n: number | null, status: string | null): string`.
- Consumes: `QualiRace` (type import only), `formatSeconds`/`lapTime` from `format.ts`.

- [ ] **Step 1: Write the failing tests**

```ts
// selection
expect(parseQualifyingSelection(new URLSearchParams(''), idx)).toEqual({ season: 2026, tab: 'race', race: null, mode: 'drivers' });
expect(parseQualifyingSelection(new URLSearchParams('season=1890&tab=x&mode=y'), idx)).toMatchObject({ season: 2026, tab: 'race', mode: 'drivers' });
expect(pickQualiRace(999999, { races: [{ raceId: 1 }, { raceId: 2 }] as QualiRace[] })).toBe(2);
// formatGained
expect(formatGained(3, 'Finished')).toBe('▲3'); expect(formatGained(-1, 'Finished')).toBe('▼1');
expect(formatGained(0, 'Finished')).toBe('0'); expect(formatGained(null, 'Engine')).toBe('DNF');
expect(formatGained(null, null)).toBe('—');
// renderQualiRace on the real 2024 Azerbaijan race
expect(el.querySelectorAll('.qr-row')).toHaveLength(20);
expect(el.querySelectorAll('.qr-cut')).toHaveLength(2);
expect(el.querySelector('.qr-row:last-child .qr-tag')!.textContent).toBe('Q2');
// a race with a 12 s gap: axis capped, that bar gets .qr-overflow
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/selection.test.ts tests/unit/qualiRace.test.ts` — FAIL.
- [ ] **Step 3: Implement.** Rows as in the spec sketch: position, code, bar (team colour, class `qr-bar`), gap label (`+0.201`; fastest lap shows `lapTime`), gained column (`formatGained`). Dividers `.qr-cut` with "out in Q2"/"out in Q1" below rows `cuts[0]` and `cuts[1]`. Axis cap: *the 75th-percentile gap × 2, at least 1.5 s*; bars beyond get `.qr-overflow` and a broken end. Tooltip (`.tooltip`, as `teamProgress.ts`): Q1/Q2/Q3 times, finish. "no time" rows have no bar.
- [ ] **Step 4: Run** — PASS. Also `npx vitest run tests/unit/clientImports.test.ts` — PASS.
- [ ] **Step 5: Commit** `feat: qualifying race chart`

### Task 4: Season tab chart

**Files:**
- Create: `src/charts/qualiSeason.ts`
- Test: `tests/unit/qualiSeason.test.ts`

**Interfaces:**
- Produces: `export function renderQualiSeason(el: HTMLElement, entries: QualiEntry[], metric: 'gap' | 'gained', colors: Map<string, string>): void`.
- Consumes: `QualiEntry` (type import), `formatGain` style labels.

- [ ] **Step 1: Write the failing tests** (real 2023 file)

```ts
renderQualiSeason(el, f.drivers, 'gap', colors);
expect(el.querySelector('.qs-label')!.textContent).toBe('VER');
expect(el.querySelectorAll('.qs-row.faded').length).toBeGreaterThan(0);
renderQualiSeason(el, f.drivers, 'gained', colors);
expect(el.querySelector('.qs-label')!.textContent).toBe('PER');   // sorted by gainedAvg desc
expect(el.querySelector('.qs-value')!.textContent).toBe('+5.0');
// entries with gainedAvg null (no finishes) are left out of the gained chart
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/qualiSeason.test.ts` — FAIL.
- [ ] **Step 3: Implement.** Gap: bars from 0, labels in whole ms (`112`), order as given (best on top, faded last). Gained: diverging bars from 0, sorted by `gainedAvg` desc within unfaded then faded, labels `+2.4`/`−1.8`. Faded rows: class `faded`, opacity 0.4. Tooltip: races, best/worst gap (gap) or total and finishes (gained).
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat: qualifying season chart`

### Task 5: Page, navigation and e2e

**Files:**
- Create: `src/pages/qualifying.astro`, `tests/e2e/qualifying.spec.ts`
- Modify: `src/layouts/Base.astro` (`['/qualifying', 'Qualifying']` after Championship), `src/pages/index.astro` (list item: "Qualifying order and gaps per GP, and who qualified best and gained most per season."), `tests/e2e/home.spec.ts`

**Interfaces:** Consumes everything above. DOM ids: `#season`, `#race`, `#mode` (Drivers | Teams toggle), tabs `#tab-race`, `#tab-season`, `#chart` (race), `#chart-gap`, `#chart-gained` (season), `#coverage` (note), `#warning` (thin).

- [ ] **Step 1: Write the failing e2e tests**

```ts
test('defaults to the latest 2026 GP with qualifying', async ({ page }) => {
  await page.goto('/qualifying');
  await expect(page.locator('.qr-row')).toHaveCount(22);       // 2026 Brazil (latest with qualifying): 22 drivers
  await expect(page.locator('#coverage')).toContainText('20 of 23 races');
});
test('2024 Azerbaijan shows cuts and the Q2 tag', async ({ page }) => {
  await page.goto('/qualifying?season=2024&race=1137');
  await expect(page.locator('.qr-cut')).toHaveCount(2);
  await expect(page.locator('.qr-tag')).toHaveText('Q2');
});
test('season tab: drivers and teams, kept in the URL', async ({ page }) => {
  await page.goto('/qualifying?season=2023');
  await page.getByRole('tab', { name: 'Season' }).click();
  await expect(page.locator('#chart-gap .qs-label').first()).toHaveText('VER');
  await page.getByRole('button', { name: 'Teams' }).click();
  await expect(page).toHaveURL(/tab=season.*mode=teams|mode=teams.*tab=season/);
  await page.reload();
  await expect(page.locator('#chart-gap .qs-label').first()).toHaveText('Red Bull');
});
test('2001 warns that the ranking says little', async ({ page }) => {
  await page.goto('/qualifying?season=2001&tab=season');
  await expect(page.locator('#warning')).toContainText('Only 1 of 17 races');
});
test('switching season twice ends on the last choice', async ({ page }) => {
  await page.goto('/qualifying');
  await page.selectOption('#season', '2010'); await page.selectOption('#season', '2023');
  await expect(page.locator('#race option:checked')).toContainText('Abu Dhabi');
});
test('fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/qualifying?season=2025');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
// home.spec: link named 'Qualifying' visible
```

- [ ] **Step 2: Run** `npm run build && npm run e2e -- tests/e2e/qualifying.spec.ts tests/e2e/home.spec.ts` — FAIL (no page).
- [ ] **Step 3: Implement the page** after `forecast.astro`: season select (newest first), tabs, GP select shown on the Race tab only, Drivers | Teams toggle on the Season tab only, two headed charts on the Season tab ("Average gap to fastest lap (ms on a 90 s lap)", "Places gained per race (finishers only)"). Coverage note "Qualifying data for N of M races" when N < M; `#warning` "Only N of M races, so this ranking says little" when `thin`. Colours via `assignTeamColors`. URL via `qualifyingParams` + `history.replaceState`. Load token guards stale fetches. Footnote: gaps are to the fastest lap anyone set in any session; places gained count from the official qualifying result.
- [ ] **Step 4: Run** the e2e command and `npx vitest run` — PASS.
- [ ] **Step 5: Commit** `feat: qualifying page`
