# Race story (Positions mode) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a third "Positions" mode to the lap times chart: every starter's running position per lap, from the grid, with selected drivers highlighted and the rest grey.

**Architecture:** The race JSON gains each driver's grid slot and whether they started. A pure `positionSeries()` in `src/lib/positions.ts` turns a race into lap 0..n positions per starter. A new renderer `src/charts/positions.ts` draws it. The lap times page swaps its checkbox for a three-way mode toggle and keeps the mode in the URL.

**Tech Stack:** Astro, TypeScript, D3, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-22-race-story-design.md`

## Global Constraints

- Mode switch copy: `Lap times · Gap to [driver] · Positions`; Gap stays the default mode.
- URL: `mode=laps|gap|positions`; `gap=CODE` keeps the reference. Back-compat: `gap=off` without `mode` → laps; `gap=CODE` without `mode` → gap.
- y = position, P1 at the top, one tick per place, P1..number of starters, axis on the left. x starts at lap 0 = grid.
- Pit lane starters (`grid = 0`) start below the last grid slot.
- Whole field drawn always; selected in team colour (dashed for second driver), others thin grey, grey drawn first. y range never depends on selection.
- Codes at both ends of highlighted lines; grey lines show code only on hover; clicking a grey line selects that driver.
- Pit dots and retirement crosses for highlighted drivers only. Lap-1 retirement (no laps) = grid dot + cross.
- Tooltip: highlighted drivers, `P4 (+3)` = position and places gained since lap 0 (`−2` for lost, `±0` for none).
- Entering Positions keeps the current chips; if none, top 5 finishers.

## Review Focus

1. Pit lane starters (2021 Hungary GIO, `grid = 0`): must sit at the bottom at lap 0, not at "P0" above P1. Pinned in Task 2.
2. Withdrawn / DNQ entries (2021 Abu Dhabi MAZ is `W`): must not count as starters, so the axis ends at P19. Pinned in Tasks 1 and 4.
3. Lap-1 retirements (2021 Hungary BOT, PER, LEC, STR): grid dot + cross, and selectable via chip in Positions mode even though `hasLaps` is false. Pinned in Tasks 2 and 4.
4. Old links (`gap=off`, `gap=HAM`) keep landing in the same mode. Pinned in Task 2.
5. The reference chip lock only applies in Gap mode: in Laps/Positions the former reference can be deselected. Pinned in Task 4.

---

### Task 1: Grid slot and starters in the race JSON

**Files:**
- Modify: `src/lib/types.ts` (Driver), `src/lib/raceData.ts:56-75`
- Test: `tests/unit/raceData.test.ts`

**Interfaces:**
- Produces: `Driver` gains `grid: number` (from `results.grid`, 0 = pit lane / none) and `started: boolean`. `retirements` additionally holds `{ driverId, lap: 0, status }` for drivers who started but have no lap rows.

- [ ] **Step 1: Write failing tests** in `raceData.test.ts` using the existing fixture style: a driver with `grid: '3'` gets `grid: 3, started: true`; a `positionText: 'W'` row and a `positionText: 'F'` row get `started: false`; a `positionText: 'R'` row with no lap rows gets `started: true, hasLaps: false` and a retirement `{ lap: 0, status }`; a driver with laps keeps their retirement lap as now.
- [ ] **Step 2: Run** `npx vitest run tests/unit/raceData.test.ts` → FAIL on missing `grid`/`started`.
- [ ] **Step 3: Implement.** `started = hasLaps || positionText === 'R'` (in the data, every no-laps row is R, F, W, D or E; only R means they took the start). Push the lap-0 retirement when `started && !hasLaps`.
- [ ] **Step 4: Run** the unit test → PASS; run `npx vitest run` → all PASS (lapTimes ignores lap-0 retirements because `byLap.get(0)` is undefined and `last` is undefined).
- [ ] **Step 5: Commit** `feat: grid slot and starters in race data`.

### Task 2: positionSeries and mode parsing

**Files:**
- Create: `src/lib/positions.ts`
- Modify: `src/lib/selection.ts`
- Test: `tests/unit/positions.test.ts`, `tests/unit/selection.test.ts`

**Interfaces:**
- Consumes: `Driver.grid`, `Driver.started` (Task 1).
- Produces:
  - `type PositionPoint = { lap: number; position: number }`
  - `positionSeries(race: Pick<RaceFile, 'drivers' | 'laps'>): { starters: number; series: Map<number, PositionPoint[]> }` — one entry per started driver; first point is lap 0 at their start rank; then `race.laps` positions as is.
  - `placesGained(series: PositionPoint[], lap: number): number | null` — lap-0 position minus position on `lap`; null if no point on that lap.
  - `formatGain(n: number): string` — `+3`, `−2` (U+2212), `±0`.
  - In `selection.ts`: `type LapMode = 'laps' | 'gap' | 'positions'`; `parseMode(mode: string | null, gap: string | null): LapMode`.

- [ ] **Step 1: Write failing tests.**
  - Start rank: drivers with `grid > 0` ranked by grid (1..n), then `grid = 0` starters after them in results order. Fixture: grids `[2, 1, 0, 3]` → lap-0 positions `[2, 1, 4, 3]`.
  - Non-starters (`started: false`) absent from `series`; `starters` counts only started drivers.
  - A started driver with no laps has exactly `[{ lap: 0, position: rank }]`.
  - `placesGained([{lap:0,position:5},{lap:1,position:2}], 1) === 3`; unknown lap → null.
  - `formatGain(3) === '+3'`, `formatGain(-2) === '−2'`, `formatGain(0) === '±0'`.
  - `parseMode('positions', null) === 'positions'`, `parseMode(null, 'off') === 'laps'`, `parseMode(null, 'HAM') === 'gap'`, `parseMode(null, null) === 'gap'`, `parseMode('bogus', 'off') === 'laps'`, `parseMode('laps', 'HAM') === 'laps'`.
- [ ] **Step 2: Run** `npx vitest run tests/unit/positions.test.ts tests/unit/selection.test.ts` → FAIL.
- [ ] **Step 3: Implement** both files.
- [ ] **Step 4: Run** the same tests → PASS.
- [ ] **Step 5: Commit** `feat: position series and lap chart mode parsing`.

### Task 3: Positions renderer

**Files:**
- Create: `src/charts/positions.ts`
- Modify: `src/styles/chart.css` (grey line style), move `secondDrivers` out of `src/charts/lapTimes.ts` to an export there (or `src/lib/teamColors.ts`) so both charts share it.

**Interfaces:**
- Consumes: `positionSeries`, `placesGained`, `formatGain` (Task 2); `assignTeamColors`.
- Produces: `renderPositions(el: HTMLElement, race: RaceFile, driverIds: number[], onPick: (driverId: number) => void): void`.

Classes the e2e test relies on: `path.field-line` (grey, one per starter not selected), `path.driver-line` (selected), `.y-axis .tick text` with text `P1`..`P{starters}`, `.start-label` / `.end-label` per selected driver, each with `data-position` set to that position, `.pit-marker`, `.retire-marker`, `rect.neutralised`, `.axis-title` "Position".

- [ ] **Step 1: Implement** following `lapTimes.ts` structure (same sizing, margins `{ top: 28, right: 48, bottom: 36, left: 48 }`, tooltip and crosshair). y: `scalePoint`-like linear `[1, starters]` → `[0, innerH]`, ticks every integer (labels thin out to every 5th plus P1 when `innerH / starters < 14`). x: `[0, maxLap]`, safety car bands as in `lapTimes.ts`. Grey lines: `stroke: var(--muted)`, width 1, opacity ~0.45, `<title>` with the code, click → `onPick(id)`, widen hit area with a transparent 8px stroke duplicate. Lap-1 retirement: dot at lap 0 + cross. Pit markers at `(p.lap, position on p.lap)`, no duration label (positions mode is about places). Tooltip rows `CODE  P4 (+3)` for selected drivers, sorted by position.
- [ ] **Step 2: Verify** with `npm run build` → completes with no type errors.
- [ ] **Step 3: Commit** `feat: positions chart renderer`.

(Rendering is covered by the e2e tests in Task 4.)

### Task 4: Mode toggle on the lap times page

**Files:**
- Modify: `src/pages/lap-times.astro`, `tests/e2e/lap-times.spec.ts`

**Interfaces:**
- Consumes: `parseMode`, `LapMode` (Task 2), `renderPositions` (Task 3).

- [ ] **Step 1: Update and add e2e tests.**
  - Existing tests that use `#gap` (`toBeChecked`, clicking it) switch to the toggle: `page.getByRole('button', { name: 'Gap to' })` has `aria-pressed="true"` by default.
  - `?season=2021&race=1073&mode=positions`: `path.driver-line` count 5, `path.field-line` count 14, y ticks are `P1`..`P19` (MAZ withdrew), URL contains `mode=positions`.
  - `?season=2021&race=1062&mode=positions&drivers=GIO,BOT`: GIO's `.start-label` has `data-position="20"` (last, pit lane start), BOT has one `.retire-marker`; BOT chip is enabled in Positions mode.
  - Clicking a `path.field-line` adds that driver to `drivers=` in the URL.
  - `?gap=off` (no mode) → "Lap times" button pressed; `?gap=HAM` → "Gap to" pressed and `#ref` = HAM's id.
  - In Positions mode with `gap=VER` in the URL, clicking the VER chip deselects VER.
- [ ] **Step 2: Run** `npx playwright test tests/e2e/lap-times.spec.ts --trace off` → new tests FAIL.
- [ ] **Step 3: Implement.** Replace the checkbox with a `.toggle` group (copy the CSS from `circuits.astro`) of three buttons; the reference select sits right after "Gap to" and is hidden unless mode is gap. Keep `mode` state; `refId` stays the remembered reference (initialised from `parseGap`, falling back to the winner when it is null). Gap mode passes `refId` to `renderLapTimes`, Laps passes null, Positions calls `renderPositions(chart, race, selected, onPick)` where `onPick` adds the driver and redraws. `withReference` and the locked chip apply only in Gap mode. `fallbackCount`: 2 for laps, 5 otherwise. Chips: in Positions mode a chip is enabled when `d.started`, else when `d.hasLaps`. `updateUrl` writes `mode` and `gap=CODE`. Update the explanatory paragraph with one sentence on Positions mode.
- [ ] **Step 4: Run** the lap times e2e file → PASS; then `npx vitest run` → PASS.
- [ ] **Step 5: Screenshot** 2021 Hungary in Positions mode at desktop and phone width for the PR (into `/mnt/project-files/mockups/race-story/`).
- [ ] **Step 6: Commit** `feat: positions mode on the lap times page`.
