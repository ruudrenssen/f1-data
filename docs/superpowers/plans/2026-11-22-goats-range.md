# GOATS Year Range Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** From/To year range on `/goats`; all boards recount for the range.

**Architecture:** `buildGoatsFile` (build time, `src/lib/goats.ts`) now emits per-season counts. A new browser-safe `src/lib/goatsRange.ts` sums them for a range and ranks them (it owns `rankEntries`, moved from `goats.ts`). The page parses `from`/`to` from the URL, fills two selects, and re-renders the boards with the existing `renderBoard`.

**Tech Stack:** Astro 7, TypeScript, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-22-goats-range-design.md`

## Global Constraints
- `src/charts/*` and the page script must not import `src/lib/csv.ts` (so `goatsRange.ts` imports nothing from `csv.ts` or `goats.ts`).
- Default range = `file.firstYear`..`file.lastYear` (1950..2026). URL params `from`, `to`; omitted from the URL when equal to the default.
- All existing GOATS behaviour (top 10 + ties, Show more to 25, titles toggle, focus detail) is unchanged.

## Review Focus
1. Invalid or reversed URL params (`from=abc`, `from=1990&to=1980`, `to=1900`): clamp to the data's years and make `to >= from`. Unit test in Task 1.
2. A range with no team titles (1950–1957): titles board in Teams mode shows "No team titles in this range." and no Show more. E2E in Task 2.
3. A range ending in 2026: titles still exclude 2026. Unit test in Task 1.
4. Expanded boards across a range change: Show more hides when the board has nothing beyond the top 10. Covered by the existing `more.hidden` rule.
5. Single-season range (from = to): detail shows one year, not "1988–1988". Existing `renderBoard` rule; unit test checks firstYear = lastYear.

---

### Task 1: Per-season data and range aggregation

**Files:**
- Create: `src/lib/goatsRange.ts`, `tests/unit/goatsRange.test.ts`
- Modify: `src/lib/goats.ts`, `src/lib/types.ts`, `tests/unit/goats.test.ts`

**Interfaces:**
- Produces (types.ts):
  - `GoatsDriverSeason = [driver: number, wins: number, poles: number, dnfs: number, title: 0 | 1, teamStarts: [team: number, starts: number][]]` (indices into `drivers`/`teams`; starts = sum of teamStarts)
  - `GoatsTeamSeason = [team: number, races: number, title: 0 | 1]`
  - `GoatsFile = { firstYear: number; lastYear: number; lastCompleteSeason: number; drivers: { ref: string; name: string }[]; teams: { ref: string; name: string }[]; seasons: { year: number; drivers: GoatsDriverSeason[]; teams: GoatsTeamSeason[] }[] }`
  - `GoatBoards = { wins: GoatEntry[]; poles: GoatEntry[]; dnfs: GoatEntry[]; driverTitles: GoatEntry[]; teamTitles: GoatEntry[] }` (`GoatEntry` unchanged)
- Produces (goatsRange.ts): `rankEntries` (moved, same signature), `aggregateGoats(file: GoatsFile, from: number, to: number): GoatBoards`, `parseGoatsRange(params: URLSearchParams, file: GoatsFile): { from: number; to: number }`
- `buildGoatsFile(t: Tables): GoatsFile` keeps its name; title flags only for completed seasons.

- [ ] **Step 1: Failing tests** in `tests/unit/goatsRange.test.ts` (real data via `buildGoatsFile(loadTables())` in `beforeAll`):
```ts
it('all time matches the old boards', () => { const b = aggregateGoats(f, 1950, 2026);
  expect(b.wins[0]).toMatchObject({ ref: 'hamilton', value: 106, starts: 400, firstYear: 2007, lastYear: 2026, constructorRef: 'mercedes' });
  expect(b.dnfs[0]).toMatchObject({ ref: 'cesaris', value: 145 }); expect(b.teamTitles[0]).toMatchObject({ ref: 'ferrari', value: 16 }); });
it('the 1980s: Prost 39 wins, Senna 42 poles', () => { const b = aggregateGoats(f, 1980, 1989);
  expect(b.wins[0]).toMatchObject({ ref: 'prost', value: 39, rank: 1 }); expect(b.poles[0]).toMatchObject({ ref: 'senna', value: 42 });
  expect(b.wins[0].lastYear).toBe(1989); });
it('2010–2026 titles: Hamilton 6, 2026 not counted', () => { const b = aggregateGoats(f, 2010, 2026);
  expect(b.driverTitles[0]).toMatchObject({ ref: 'hamilton', value: 6 }); expect(b.driverTitles.reduce((s, e) => s + e.value, 0)).toBe(16); });
it('no team titles before 1958', () => expect(aggregateGoats(f, 1950, 1957).teamTitles).toEqual([]));
it('single season has one year', () => expect(aggregateGoats(f, 1988, 1988).wins[0]).toMatchObject({ ref: 'senna', value: 8, firstYear: 1988, lastYear: 1988 }));
it('parses and clamps the range', () => {
  const p = (q: string) => parseGoatsRange(new URLSearchParams(q), f);
  expect(p('')).toEqual({ from: 1950, to: 2026 }); expect(p('from=1980&to=1989')).toEqual({ from: 1980, to: 1989 });
  expect(p('from=abc&to=1900')).toEqual({ from: 1950, to: 1950 }); expect(p('from=1990&to=1980')).toEqual({ from: 1990, to: 1990 }); });
```
Move the two `rankEntries` tests here; reduce `goats.test.ts` to shape checks (`firstYear` 1950, `lastYear` 2026, `lastCompleteSeason` 2025, no title flags in 2026).
- [ ] **Step 2:** `npx vitest run tests/unit/goatsRange.test.ts` → FAIL (module missing).
- [ ] **Step 3:** Implement. `goats.ts` keeps its counting rules but buckets by season; `goatsRange.ts` sums seasons in range, favourite team = most starts in range (tie: lower team index), then `rankEntries`.
- [ ] **Step 4:** `npx vitest run` → all pass; `npm run data` writes `public/data/goats.json` < 300 KB.
- [ ] **Step 5:** Commit `feat: per-season GOATS data and range aggregation`.

### Task 2: Range controls on the page

**Files:** Modify `src/pages/goats.astro`, `tests/e2e/goats.spec.ts`.

**Interfaces:** Consumes `aggregateGoats`, `parseGoatsRange` (Task 1), `renderBoard` (unchanged).

Markup: `<div class="controls">` above the boards with `<label>From <select id="from"></select></label>` and `<label>To <select id="to"></select></label>`, options `firstYear..lastYear`. On change: if from > to, set the other select to match; update the URL with `history.replaceState` (drop params equal to defaults); re-aggregate and redraw all boards. Empty board → `.goat-body` shows `<p class="muted">No team titles in this range.</p>` (titles) or "Nothing in this range." (others). Footnote "Titles up to {lastCompleteSeason}" only when `to > lastCompleteSeason`.

- [ ] **Step 1: Failing e2e tests**
```ts
test('range from the URL recounts the boards', async ({ page }) => {
  await page.goto('/goats?from=1980&to=1989');
  await expect(page.locator('#from')).toHaveValue('1980'); await expect(page.locator('#to')).toHaveValue('1989');
  await expect(page.locator('[data-board="wins"] .goat-row').first()).toContainText('Alain Prost');
});
test('changing the range updates boards and URL', async ({ page }) => {
  await page.goto('/goats');
  await page.locator('#to').selectOption('1957');
  await expect(page).toHaveURL(/to=1957/);
  await expect(page.locator('[data-board="wins"] .goat-row').first()).toContainText('Juan Fangio');
  await page.locator('#titles-teams').click();
  await expect(page.getByText('No team titles in this range.')).toBeVisible();
});
test('From after To moves To along', async ({ page }) => {
  await page.goto('/goats?from=1980&to=1989');
  await page.locator('#from').selectOption('1995');
  await expect(page.locator('#to')).toHaveValue('1995');
});
```
- [ ] **Step 2:** `npx playwright test tests/e2e/goats.spec.ts --trace off` → new tests FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Same command → all goats tests pass; `npx vitest run tests/unit/clientImports.test.ts` passes. Screenshot `/goats?from=1980&to=1989` desktop + phone to `/mnt/project-files/mockups/goats/`.
- [ ] **Step 5:** Commit `feat: year range on the GOATS page`.
