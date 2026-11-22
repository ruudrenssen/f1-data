# Championship Round Slider Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A round slider (with play button) that replays one season of the championship chart, plus a "title decided" marker from 1991 on.

**Architecture:** The build step adds, per season file, the round index at which each title was decided (computed from results + sprint results). The chart gets an `upTo` round index and draws lines, labels, tooltip and marker only up to it. The page adds a range input + play button and keeps the round in the URL.

**Tech Stack:** Astro 7, D3, TypeScript, Vitest (unit), Playwright (e2e).

**Spec:** `docs/superpowers/specs/2026-11-21-championship-slider-design.md` (builds on `2026-11-15-championship-design.md`).

## Global Constraints

- Marker only for seasons **from 1991 on**; `decided` is `null` for earlier seasons.
- "Decided" = the leader's lead over P2 is **strictly bigger** than the points still available after that round. A finished season whose title is still not decided by that rule (tie on countback) is marked at its last round.
- The slider stays inside one season. Default round = last run round; that default is left out of the URL.
- The x-axis keeps the full calendar and the y-axis is scaled to the season-end totals of the visible entries (already what `maxPoints` does over all points: keep it).
- Play steps one round every **1000 ms** and stops at the last run round.

## Review Focus

1. **Season where no round is decided yet (2026 so far):** no marker, no error. → Task 1 test `2026 drivers not decided while rounds remain` (asserted only if true in data; see step).
2. **URL `round` out of range, not a number, or pointing at an unrun round:** falls back to the last run round. → Task 2 tests.
3. **Switching season while playing:** play stops and the slider resets to the new season's last run round. → Task 3 e2e `changing season stops play and resets the slider`.
4. **Pressing play at the last round:** starts again from round 1 instead of doing nothing. → Task 3 e2e `play from the end restarts at round 1`.
5. **Slider before the deciding round:** marker hidden; at or after it: shown. → Task 3 e2e.

---

### Task 1: "Title decided" round in the season files

**Files:**
- Create: `src/lib/decided.ts`
- Modify: `src/lib/types.ts` (ChampionshipFile), `src/lib/championship.ts` (`buildChampionshipFiles`), `src/lib/raceData.ts` (add `sprint_results` to `Tables` and `loadTables`)
- Test: `tests/unit/decided.test.ts`, `tests/unit/championship.test.ts`

**Interfaces:**
- Produces:
  - `type ChampDecided = { round: number /* index into rounds */; ref: string /* champion's entry ref */ }`
  - `ChampionshipFile.decided: { drivers: ChampDecided | null; constructors: ChampDecided | null }`
  - `availablePerRound(raceMax: (number | null)[], sprintMax: (number | null)[], isSprint: boolean[]): number[]` in `src/lib/decided.ts`
  - `decidedRound(entries: ChampEntry[], rounds: ChampRound[], available: number[]): ChampDecided | null` in `src/lib/decided.ts`

- [ ] **Step 1: Write the failing unit tests** in `tests/unit/decided.test.ts`

```ts
describe('availablePerRound', () => {
  it('uses the season floor for unrun rounds', () =>
    expect(availablePerRound([26, 26, 25, null], [null, null, null, null], [false, false, false, false])).toEqual([26, 26, 26, 26]));
  it('keeps a one-off bigger round (double points)', () =>
    expect(availablePerRound([25, 25, 50], [null, null, null], [false, false, false])).toEqual([25, 25, 50]));
  it('raises a shortened race to the floor', () =>
    expect(availablePerRound([25, 12.5, 25], [null, null, null], [false, false, false])).toEqual([25, 25, 25]));
  it('adds sprint points on sprint weekends, floor for unrun sprints', () =>
    expect(availablePerRound([25, 25, null], [8, 8, null], [true, false, true])).toEqual([33, 25, 33]));
});
describe('decidedRound', () => {
  // two entries, 3 rounds, 10 available per round
  it('decides when the lead beats what is left', () => …expect(decidedRound([a([10,20,30]), b([0,0,5])], rounds3done, [10,10,10])).toEqual({ round: 1, ref: 'a' }));
  it('does not decide on a lead equal to what is left', () => …lead 10 with 10 left at round 1 → round 2);
  it('marks the last round of a finished season tied on points', () => …a([10,20,30]) b([10,20,30]) positions a=1 → { round: 2, ref: 'a' });
  it('is null while rounds remain and the lead is too small', () => … last round not done → null);
});
```

The leader at round k is the entry with `positions[k] === 1`; the gap is to the best other `points[k]`. Points "still available after k" = sum of `available[k+1..]`.

- [ ] **Step 2: Run** `npx vitest run tests/unit/decided.test.ts` — Expected: FAIL (module not found).

- [ ] **Step 3: Implement both functions in `src/lib/decided.ts`.**

`availablePerRound`: race floor = the highest per-round race max that occurs in at least 2 rounds (fallback: the highest seen); each round = `max(own ?? 0, floor)`; sprint likewise with its own floor, added only where `isSprint[i]`.

- [ ] **Step 4: Run** the same command — Expected: PASS.

- [ ] **Step 5: Wire it into `buildChampionshipFiles`.** Add `sprint_results` to `Tables`/`loadTables`. Per season (only `year >= 1991`, else `decided: { drivers: null, constructors: null }`):
  - drivers: `raceMax[i]` = max `results.points` at that race; `sprintMax[i]` = max `sprint_results.points`.
  - constructors: same, but summing points per `constructorId` within the race/sprint first.
  - `isSprint[i]` = sprint results exist for the race, or `races.sprint_date` is not `\N`.
  - `constructors` decided is `null` when `consEntries` is `null`.

- [ ] **Step 6: Add real-data tests** to `tests/unit/championship.test.ts` (round = index, so round number − 1):

```ts
it('2021 drivers decided at the last round (Abu Dhabi)', () => expect(f(2021).decided.drivers).toEqual({ round: 21, ref: 'max_verstappen' }));
it('2014 double points: decided at Abu Dhabi, not before', () => expect(f(2014).decided.drivers).toEqual({ round: 18, ref: 'hamilton' }));
it('2020 Hamilton decided in Turkey', () => expect(f(2020).decided.drivers).toEqual({ round: 13, ref: 'hamilton' }));
it('2023 Verstappen decided in Qatar', () => expect(f(2023).decided.drivers).toEqual({ round: 16, ref: 'max_verstappen' }));
it('2023 Red Bull constructors decided in Japan', () => expect(f(2023).decided.constructors).toEqual({ round: 15, ref: 'red_bull' }));
it('no marker before 1991', () => expect(f(1990).decided).toEqual({ drivers: null, constructors: null }));
```

For 2026: print `f(2026).decided.drivers` and add a test pinning whatever is correct from the standings (null if P1's lead ≤ points available in rounds 21–23).

- [ ] **Step 7: Run** `npx vitest run tests/unit/championship.test.ts tests/unit/decided.test.ts` — Expected: PASS. If a real-season expectation fails, check the standings by hand before changing either code or test.

- [ ] **Step 8: Commit** — `feat: compute the round each championship was decided`

---

### Task 2: Round in the URL

**Files:**
- Modify: `src/lib/selection.ts`
- Test: `tests/unit/selection.test.ts` (championship block)

**Interfaces:**
- Produces:
  - `lastRunRound(rounds: Pick<ChampRound, 'done'>[]): number` → index of the last done round.
  - `parseChampionshipRound(params: URLSearchParams, rounds: Pick<ChampRound, 'round' | 'done'>[]): number` → index; `round` param is the 1-based round number.
  - `championshipParams(season, mode, show, round?: number)` — `round` is the 1-based number; omitted from the string when `undefined`.

- [ ] **Step 1: Failing tests**

```ts
const rounds = [1, 2, 3, 4].map((round, i) => ({ round, done: i < 3 }));
it('round defaults to the last run round', () => expect(parseChampionshipRound(new URLSearchParams(''), rounds)).toBe(2));
it('reads a run round', () => expect(parseChampionshipRound(new URLSearchParams('round=1'), rounds)).toBe(0));
it('ignores unrun, unknown and junk rounds', () => {
  for (const q of ['round=4', 'round=99', 'round=x', 'round=0']) expect(parseChampionshipRound(new URLSearchParams(q), rounds)).toBe(2);
});
it('writes the round when given', () => expect(championshipParams(2021, 'drivers', ['a'], 5).toString()).toBe('season=2021&mode=drivers&show=a&round=5'));
```
The existing `writes the URL` test must keep passing unchanged.

- [ ] **Step 2: Run** `npx vitest run tests/unit/selection.test.ts` — FAIL.
- [ ] **Step 3: Implement** the three in `src/lib/selection.ts`.
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** — `feat: keep the championship round in the URL`

---

### Task 3: Chart up to a round, marker, slider and play

**Files:**
- Modify: `src/charts/championship.ts`, `src/pages/championship.astro`
- Test: `tests/unit/championshipChart.test.ts`, `tests/e2e/championship.spec.ts`

**Interfaces:**
- Consumes: `ChampionshipFile.decided` (Task 1); `lastRunRound`, `parseChampionshipRound`, `championshipParams(…, round?)` (Task 2).
- Produces: `renderChampionship(el, file, entries, colors, opts: { upTo: number; decided: ChampDecided | null; championLabel: string | null })`; helper `endLabel(e: ChampEntry, i: number): string` exported from `src/charts/championship.ts`.

- [ ] **Step 1: Failing unit test** for the label text:

```ts
it('labels a line end with points and position', () =>
  expect(endLabel({ ...e([0, 25, 43]), positions: [null, 1, 2] }, 2)).toBe('X 43 · P2'));
it('leaves out a missing position', () => expect(endLabel(e([0, 25]), 1)).toBe('X 25'));
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/championshipChart.test.ts` — FAIL.

- [ ] **Step 3: Chart changes in `src/charts/championship.ts`:**
  - Lines use only points with index ≤ `upTo`; y domain stays `maxPoints(entries)` over the whole season.
  - End labels sit at each line's point at `upTo` and use `endLabel`; widen `margin.right` to 120.
  - Tooltip snaps only to done rounds ≤ `upTo`.
  - If `decided && decided.round <= upTo` (and `championLabel`): a dashed vertical `line.decided-mark` at `x(decided.round)` and a `text.decided-label` reading `` `${championLabel} champion` `` at the top of the plot.
  - Leave lines/labels static (no transitions): redraw per slider step is the simplest correct thing.

- [ ] **Step 4: Run** the unit test — PASS.

- [ ] **Step 5: Page changes in `src/pages/championship.astro`:**
  - Under `#chart`: `<div class="scrub"><button type="button" id="play" aria-label="Play">▶</button><input type="range" id="round" min="0" step="1" aria-label="Round"><span id="round-label"></span></div>`. `max` = `lastRunRound(file.rounds)`; label = `Round ${r.round} · ${shortRaceName(r.name)}`.
  - State `upTo`. On season load: `upTo = keepRound ?? lastRunRound` (URL only on first load); stop play. Mode switch keeps `upTo`.
  - `input` on the slider: stop play, set `upTo`, redraw, update URL.
  - `updateUrl` passes `rounds[upTo].round` only when `upTo !== lastRunRound`.
  - Play: if `upTo` is the last run round, start at 0; `setInterval` 1000 ms, advance, stop at the last run round; button shows ⏸ / `aria-label="Pause"` while playing.
  - `draw()` passes `{ upTo, decided: file.decided[mode], championLabel }`, where `championLabel` is the `label` of the entry in `entries()` whose `ref === decided.ref` (marker shows even if that entry's chip is off).
  - Update the note under the chart: add "The flag marks the round the title could no longer be lost (from 1991)."

- [ ] **Step 6: E2E tests** in `tests/e2e/championship.spec.ts`:

```ts
test('slider defaults to the last run round and is left out of the URL', …goto ?season=2021 → #round value '21', URL has no round=);
test('dragging back hides the marker and puts the round in the URL', …fill('#round','10') → .decided-mark count 0, URL /round=11/, label text contains 'Round 11');
test('marker shows at the deciding round', …goto ?season=2023&round=17 → .decided-label text 'VER champion');
test('no marker before 1991', …?season=1988 → .decided-mark count 0);
test('round in the URL is restored', …?season=2021&round=5 → #round value '4');
test('play from the end restarts at round 1', …?season=2021 click #play → #round value '0' within 500ms, then '1' within 1500ms);
test('changing season stops play and resets the slider', …play, selectOption('#season','2023') → #play aria-label 'Play', #round value = last index of 2023);
```

- [ ] **Step 7: Run** `npm run build && npm run e2e -- tests/e2e/championship.spec.ts` — Expected: all pass (old championship tests included).

- [ ] **Step 8: Check by eye:** screenshot 2021 at round 22 and 2023 at round 17 (desktop + 390 px phone) to confirm labels fit and the slider spans the width with a 16 px gutter.

- [ ] **Step 9: Commit** — `feat: round slider and title-decided marker on the championship chart`

---

### Task 4: Wrap-up

- [ ] Run `npx vitest run` and `npm run e2e` once in full.
- [ ] Copy the plan and spec into `/mnt/project-files/plans/` and `/mnt/project-files/specs/`, push, open the PR.
