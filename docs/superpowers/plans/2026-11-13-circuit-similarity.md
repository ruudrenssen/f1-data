# Circuit Similarity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A `/circuits` page showing which circuits rank the teams in a similar order, as a network (default) or a full similarity grid, per era.

**Architecture:** A pure module computes per-team values per race (race pace ratio from the existing `teamRatios`, plus a qualifying ratio), removes each team's season level, correlates circuit pairs and cluster-orders them. `scripts/build-data.ts` writes the result for three periods to `public/data/circuits.json`. The page fetches that one file and renders it with D3 in one of two chart modules.

**Tech Stack:** TypeScript, Astro 7, D3 7 (incl. d3-force), Vitest, Playwright — all already in the repo.

**Spec:** `docs/superpowers/specs/2026-11-13-circuit-similarity-design.md` (mockups next to it). Read it before starting.

## Global Constraints

- Seasons used: 2014 – 2025. `LAST_SEASON = 2025`; 2026 is in no period.
- Periods: `2014` "2014–2025" (default), `2014-2021` "Hybrid era, 2014–2021", `2022` "Ground-effect era, 2022–2025".
- Drop a team value at a race when its ratio is more than 5% off the field (`MAX_OFF = 0.05`, i.e. keep `0.95 ≤ ratio ≤ 1.05`).
- Pair correlation is Pearson over shared (season, constructorId) keys; `r = null` when shared `n < 15` (`MIN_SHARED = 15`).
- A circuit is in a period when it has at least 3 races with lap data in that period (`MIN_RACES = 3`).
- Network link: `r ≥ 0.3` and `n ≥ 15`; dashed when `n < 60`. Only positive links.
- Grid colour: diverging teal (alike) / neutral (0) / orange (opposite), clamped at ±0.6; opacity by `n`, minimum ~0.25.
- Circuits are keyed by `circuitId`; sprint races are not used.
- URL: `?view=network|grid&period=2014|2014-2021|2022&circuit=<circuitRef>`; invalid values fall back to network / 2014 / none.
- Every new number constant lives at the top of `src/lib/circuitSimilarity.ts` and is exported.

## Review Focus

1. A `circuit` in the URL that is not in the chosen period (e.g. `circuit=vegas&period=2014-2021`) → selection is dropped silently, page renders normally. Test in Task 3.
2. Switching period or view with a circuit selected → the selection survives when the circuit exists in the new period, otherwise it clears. Test in Task 5.
3. A selected circuit whose row has no non-null `r` → panel says "Not enough shared seasons to compare." instead of empty lists. Test in Task 3 (`rankPartners` returns empty lists) and Task 4 (panel copy).
4. Reloading the same URL gives the same network layout (deterministic force layout). Test in Task 4.
5. Narrow screens: the ~28-column grid scrolls horizontally inside the chart box instead of widening the page. Test in Task 5.

---

### Task 1: Similarity maths

**Files:**
- Create: `src/lib/circuitSimilarity.ts`
- Test: `tests/unit/circuitSimilarity.test.ts`

**Interfaces:**
- Produces:
  - constants `LAST_SEASON = 2025`, `MAX_OFF = 0.05`, `MIN_SHARED = 15`, `MIN_RACES = 3`, `LINK_R = 0.3`, `SOLID_N = 60`
  - `type TeamValue = { circuitId: number; year: number; constructorId: number; value: number }`
  - `pearson(x: number[], y: number[]): number | null` — null when length < 2 or either side has zero variance
  - `seasonResiduals(values: TeamValue[]): TeamValue[]` — input values are ratios
  - `combine(race: TeamValue[], quali: TeamValue[]): TeamValue[]`
  - `similarity(values: TeamValue[], circuitIds: number[]): { r: (number | null)[][]; n: number[][] }`
  - `clusterOrder(r: (number | null)[][]): number[]`

- [ ] **Step 1: Write the failing tests**

```ts
describe('pearson', () => {
  it('is 1 for a perfect line', () => expect(pearson([1, 2, 3], [2, 4, 6])).toBeCloseTo(1));
  it('is -1 for an inverted line', () => expect(pearson([1, 2, 3], [3, 2, 1])).toBeCloseTo(-1));
  it('is null without variance', () => expect(pearson([1, 1, 1], [1, 2, 3])).toBeNull());
});

describe('seasonResiduals', () => {
  it('drops values more than 5% off the field', () => {
    const out = seasonResiduals([v(1, 2020, 1, 1.06), v(1, 2020, 2, 0.94), v(1, 2020, 3, 1.05)]);
    expect(out.map((x) => x.constructorId)).toEqual([3]);
  });
  it('averages two races at one circuit in one season', () => {
    // team 1: circuit 1 twice (1.00, 1.02 → 1.01), circuit 2 once (1.03); season median 1.02
    const out = seasonResiduals([v(1, 2020, 1, 1.0), v(1, 2020, 1, 1.02), v(2, 2020, 1, 1.03)]);
    expect(out).toHaveLength(2);
    expect(out.find((x) => x.circuitId === 1)!.value).toBeCloseTo(-0.01);
    expect(out.find((x) => x.circuitId === 2)!.value).toBeCloseTo(0.01);
  });
  it('subtracts the median per team and season, not across seasons', () => {
    const out = seasonResiduals([v(1, 2020, 1, 0.98), v(2, 2020, 1, 0.99), v(1, 2021, 1, 1.02), v(2, 2021, 1, 1.03)]);
    expect(out.find((x) => x.year === 2021 && x.circuitId === 2)!.value).toBeCloseTo(0.005);
  });
});

describe('combine', () => {
  it('averages race and quali, keeps a lone value', () => {
    const out = combine([v(1, 2020, 1, 0.02), v(2, 2020, 1, 0.04)], [v(1, 2020, 1, 0.0)]);
    expect(out.find((x) => x.circuitId === 1)!.value).toBeCloseTo(0.01);
    expect(out.find((x) => x.circuitId === 2)!.value).toBeCloseTo(0.04);
  });
});

describe('similarity', () => {
  it('correlates over shared team-seasons and nulls when n < 15', () => {
    // circuits 1 and 2 identical over 16 team-seasons; circuit 3 shares only 10
    const { r, n } = similarity(fixture(), [1, 2, 3]);
    expect(r[0][1]).toBeCloseTo(1);
    expect(n[0][1]).toBe(16);
    expect(r[0][2]).toBeNull();
    expect(n[0][2]).toBe(10);
    expect(r[0][0]).toBe(1);
  });
});

describe('clusterOrder', () => {
  it('puts alike circuits next to each other', () => {
    const r = [[1, -0.5, 0.8, -0.4], [-0.5, 1, -0.3, 0.7], [0.8, -0.3, 1, null], [-0.4, 0.7, null, 1]];
    const o = clusterOrder(r);
    expect(o).toHaveLength(4);
    expect(Math.abs(o.indexOf(0) - o.indexOf(2))).toBe(1);
    expect(Math.abs(o.indexOf(1) - o.indexOf(3))).toBe(1);
  });
});
```
with helpers `v(circuitId, year, constructorId, value)` and `fixture()` (build in the test file).

- [ ] **Step 2: Run** `npx vitest run tests/unit/circuitSimilarity.test.ts` — Expected: FAIL (module not found)

- [ ] **Step 3: Implement the functions in `src/lib/circuitSimilarity.ts`**

Order inside `seasonResiduals`: keep `1 - MAX_OFF <= value <= 1 + MAX_OFF` (compare the ratio to the bounds, not `Math.abs(value - 1)`, so 1.05 is kept despite float error) → mean per (circuit, year, team) → subtract `median` (from `src/lib/stats.ts`) per (year, team). `clusterOrder` is average-linkage agglomerative clustering on distance `1 − r` (null → 0), leaf order = concatenation order of merged clusters (left cluster first); ties broken by lowest index so the result is deterministic.

- [ ] **Step 4: Run** the same command — Expected: PASS

- [ ] **Step 5: Commit** `feat: circuit similarity maths`

---

### Task 2: Build `circuits.json` from the real data

**Files:**
- Modify: `src/lib/circuitSimilarity.ts` (add builders)
- Modify: `src/lib/raceData.ts` (`Tables` + `loadTables` gain `'qualifying' | 'circuits'`)
- Modify: `src/lib/types.ts` (add file types)
- Modify: `scripts/build-data.ts` (write `public/data/circuits.json`)
- Modify: `src/lib/data.ts` (add `fetchCircuits`)
- Test: `tests/unit/circuitSimilarity.test.ts`

**Interfaces:**
- Consumes: Task 1; `teamRatios(race)` from `src/lib/pace.ts`; `RaceFile`, `Tables`, `loadTables`, `buildRaceFiles`.
- Produces (in `types.ts`):
  - `type CircuitInfo = { circuitId: number; ref: string; name: string; races: number }`
  - `type PeriodData = { id: string; label: string; from: number; to: number; circuits: CircuitInfo[]; order: number[]; r: (number | null)[][]; n: number[][] }`
  - `type CircuitsFile = { periods: PeriodData[] }`
- Produces (in `circuitSimilarity.ts`):
  - `PERIODS: { id: string; label: string; from: number; to: number }[]` — exactly the three in Global Constraints, default first
  - `parseQualiTime(s: string | null): number | null` — `"1:26.572"` → `86572`; `null`, `"\N"`, `""` → `null`
  - `qualiValues(t: Tables): TeamValue[]` — per race ≤ `LAST_SEASON`: team best = min over its drivers and Q1–Q3; ratio = team best / median of all team bests at that race
  - `raceValues(races: RaceFile[], circuitOf: Map<number, number>): TeamValue[]` — from `teamRatios`, skipping `ratio: null`; `circuitOf` maps raceId → circuitId
  - `shortName(ref: string, location: string): string`
  - `buildCircuitsFile(t: Tables, races: RaceFile[]): CircuitsFile`
- `src/lib/data.ts`: `fetchCircuits = () => getJson<CircuitsFile>('/data/circuits.json')`

- [ ] **Step 1: Write the failing tests**

```ts
describe('parseQualiTime', () => {
  it('parses m:ss.sss', () => expect(parseQualiTime('1:26.572')).toBe(86572));
  it('handles missing values', () => { expect(parseQualiTime(null)).toBeNull(); expect(parseQualiTime('\\N')).toBeNull(); expect(parseQualiTime('')).toBeNull(); });
});

describe('circuits file from the real data', () => {
  let file: CircuitsFile;
  beforeAll(() => { const t = loadTables(); file = buildCircuitsFile(t, buildRaceFiles(t)); }, 120_000);
  const period = (id: string) => file.periods.find((p) => p.id === id)!;
  const r = (p: PeriodData, a: string, b: string) => {
    const i = p.circuits.findIndex((c) => c.ref === a), j = p.circuits.findIndex((c) => c.ref === b);
    return p.r[i][j];
  };
  it('has the three periods, default first, none past 2025', () => {
    expect(file.periods.map((p) => p.id)).toEqual(['2014', '2014-2021', '2022']);
    expect(Math.max(...file.periods.map((p) => p.to))).toBe(2025);
  });
  it('includes Las Vegas and leaves out Madrid', () => {
    expect(period('2014').circuits.some((c) => c.ref === 'vegas')).toBe(true);
    expect(period('2014').circuits.some((c) => c.ref === 'madring')).toBe(false);
  });
  it('finds Monza like Baku and unlike Zandvoort', () => {
    expect(r(period('2014'), 'monza', 'baku')!).toBeGreaterThan(0);
    expect(r(period('2014'), 'monza', 'zandvoort')!).toBeLessThan(0);
  });
  it('has square matrices and a full order', () => {
    for (const p of file.periods) {
      expect(p.r).toHaveLength(p.circuits.length);
      expect(p.n[0]).toHaveLength(p.circuits.length);
      expect([...p.order].sort((a, b) => a - b)).toEqual(p.circuits.map((_, i) => i));
    }
  });
  it('uses short names', () => expect(period('2014').circuits.find((c) => c.ref === 'hungaroring')!.name).toBe('Hungary'));
});
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/circuitSimilarity.test.ts` — Expected: FAIL

- [ ] **Step 3: Implement the builders, types, `loadTables` change, `fetchCircuits`**

`buildCircuitsFile`: compute race and quali `TeamValue`s once for 2014–`LAST_SEASON`, `seasonResiduals` each, `combine`; then per period filter by year, pick circuits with ≥ `MIN_RACES` races with lap data (count from `races`, i.e. `RaceFile`s, in that period), sort circuits by name, run `similarity` and `clusterOrder`. `races` count in `CircuitInfo` is per period. `shortName` mapping (fallback `location`): `hungaroring→Hungary`, `marina_bay→Singapore`, `yas_marina→Abu Dhabi`, `red_bull_ring→Red Bull Ring`, `catalunya→Barcelona`, `bahrain→Bahrain`, `losail→Qatar`, `americas→Austin`, `rodriguez→Mexico City`, `interlagos→Interlagos`, `villeneuve→Montreal`, `ricard→Paul Ricard`, `sepang→Sepang`, `vegas→Las Vegas`, `monaco→Monaco`, `albert_park→Melbourne`, `jeddah→Jeddah`, `miami→Miami`, `shanghai→Shanghai`, `spa→Spa`. Round `r` to 3 decimals in the output.

- [ ] **Step 4: Run** the tests, then `npm run data` — Expected: PASS, and `public/data/circuits.json` exists (log line gains the number of periods/circuits)

- [ ] **Step 5: Commit** `feat: build circuit similarity data`

---

### Task 3: Selection and ranking helpers

**Files:**
- Modify: `src/lib/selection.ts`
- Create: `src/lib/circuitPartners.ts`
- Test: `tests/unit/selection.test.ts`, `tests/unit/circuitPartners.test.ts`

**Interfaces:**
- Consumes: `CircuitsFile`, `PeriodData` (Task 2).
- Produces:
  - `type CircuitSelection = { view: 'network' | 'grid'; period: string; circuit: string | null }`
  - `parseCircuitSelection(params: URLSearchParams, file: CircuitsFile): CircuitSelection`
  - `circuitParams(sel: CircuitSelection): URLSearchParams` — omits `circuit` when null
  - `rankPartners(p: PeriodData, index: number, count = 5): { similar: { index: number; r: number }[]; opposite: { index: number; r: number }[] }` — similar = highest positive r first, opposite = most negative first, nulls and self excluded, an r of exactly 0 in neither

- [ ] **Step 1: Write the failing tests**

```ts
it('defaults to network, first period, no circuit', () =>
  expect(parseCircuitSelection(new URLSearchParams(''), file)).toEqual({ view: 'network', period: '2014', circuit: null }));
it('reads valid values', () =>
  expect(parseCircuitSelection(new URLSearchParams('view=grid&period=2022&circuit=monza'), file)).toEqual({ view: 'grid', period: '2022', circuit: 'monza' }));
it('falls back on invalid view and period', () =>
  expect(parseCircuitSelection(new URLSearchParams('view=map&period=1999'), file)).toMatchObject({ view: 'network', period: '2014' }));
it('drops a circuit that is not in the period', () =>
  expect(parseCircuitSelection(new URLSearchParams('period=2014-2021&circuit=vegas'), file).circuit).toBeNull());
```
(`file` = small hand-built `CircuitsFile`: period `2014` with monza+vegas, `2014-2021` with monza only, `2022` with monza.)

```ts
it('ranks partners and skips nulls', () => {
  const p = periodWith([[1, 0.5, -0.4, null, 0.2], ...]); // 5 circuits
  expect(rankPartners(p, 0)).toEqual({ similar: [{ index: 1, r: 0.5 }, { index: 4, r: 0.2 }], opposite: [{ index: 2, r: -0.4 }] });
});
it('returns empty lists when a row is all null', () => expect(rankPartners(allNull, 0)).toEqual({ similar: [], opposite: [] }));
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/selection.test.ts tests/unit/circuitPartners.test.ts` — Expected: FAIL
- [ ] **Step 3: Implement** the three functions.
- [ ] **Step 4: Run** the same — Expected: PASS
- [ ] **Step 5: Commit** `feat: circuit selection and partner ranking`

---

### Task 4: Page with the network view

**Files:**
- Create: `src/charts/circuitNetwork.ts`
- Create: `src/pages/circuits.astro`
- Modify: `src/layouts/Base.astro` (nav link "Circuit similarity" → `/circuits`)
- Modify: `src/pages/index.astro` (list entry: "Circuit similarity" — "Which circuits reward the same car: teams strong at one tend to be strong at the other.")
- Modify: `src/styles/chart.css`
- Test: `tests/e2e/circuits.spec.ts`

**Interfaces:**
- Consumes: `fetchCircuits`, `parseCircuitSelection`, `circuitParams`, `rankPartners`, constants `LINK_R`, `MIN_SHARED`, `SOLID_N`.
- Produces: `renderCircuitNetwork(el: HTMLElement, p: PeriodData, selected: number | null, onSelect: (index: number | null) => void): void`

Page layout (follow `team-progress.astro`): `<h1>Circuit similarity</h1>`; controls: a two-button toggle (`#view-network`, `#view-grid`, `aria-pressed`) and `<select id="period">` with the period labels; subtitle "Circuits are linked when teams tend to be strong or weak at both in the same season."; `#chart`; `#partners` panel (beside the chart when wide, below when narrow); a muted footnote explaining the measure (race pace and qualifying, each team compared with its own season average, 2026 not included yet). The URL is updated with `history.replaceState` + `circuitParams`. Failed fetch → `<p class="error">Couldn't load the circuit data.</p>` in `#chart`.

Network rendering: nodes `circle.circuit-node` with `text.circuit-label`, links `line.circuit-link` (class `tentative` + `stroke-dasharray` when `n < SOLID_N`), stroke width scales with `r`. Deterministic layout: initial positions on a circle in `p.order` order, `forceSimulation(...).stop()` then a fixed 300 `tick()`s before drawing. Clicking a node calls `onSelect`; selected node + its links get class `selected`, others `dimmed`. Hover a link → tooltip with both names, `r` (2 decimals) and "N shared team-seasons". Escape or clicking the selected node again clears.

Partners panel: heading = circuit name; "Most alike" and "Most opposite" lists from `rankPartners` showing name and `r`; when both lists are empty: "Not enough shared seasons to compare."; when nothing is selected: "Click a circuit to see its closest and most opposite circuits."

- [ ] **Step 1: Write the failing e2e test**

```ts
test('shows the network by default', async ({ page }) => {
  await page.goto('/circuits');
  await expect(page.locator('#view-network')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.locator('.circuit-node').count()).toBeGreaterThanOrEqual(20);
  expect(await page.locator('.circuit-link').count()).toBeGreaterThan(0);
});
test('selecting Monza lists Baku as alike and keeps it in the URL', async ({ page }) => {
  await page.goto('/circuits');
  await page.locator('.circuit-node[data-ref="monza"]').click();
  await expect(page).toHaveURL(/circuit=monza/);
  await expect(page.locator('#partners')).toContainText('Baku');
});
test('lays out the same way on reload', async ({ page }) => {
  await page.goto('/circuits');
  const pos = () => page.locator('.circuit-node[data-ref="monza"]').evaluate((n) => `${n.getAttribute('cx')},${n.getAttribute('cy')}`);
  const first = await pos();
  await page.reload();
  expect(await pos()).toBe(first);
});
```

- [ ] **Step 2: Run** `npm run build && npm run e2e -- tests/e2e/circuits.spec.ts` — Expected: FAIL (404)
- [ ] **Step 3: Implement** the chart module, page, nav/index links, CSS.
- [ ] **Step 4: Run** the same — Expected: PASS. Also run `npm test` and the full `npm run e2e` (home page test may count nav links; update it if so).
- [ ] **Step 5: Commit** `feat: circuit similarity page with network view`

---

### Task 5: Grid view and view/period switching

**Files:**
- Create: `src/charts/circuitGrid.ts`
- Modify: `src/pages/circuits.astro`
- Modify: `src/styles/chart.css`
- Test: `tests/e2e/circuits.spec.ts`

**Interfaces:**
- Consumes: Task 4 page; `PeriodData`.
- Produces: `renderCircuitGrid(el: HTMLElement, p: PeriodData, selected: number | null, onSelect: (index: number | null) => void): void`

Grid rendering (as mockup `2026-11-13-circuit-similarity-grid.png`): full square, rows and columns in `p.order`; `rect.grid-cell` with `data-a`/`data-b` = circuit refs; colour `d3.scaleDiverging` from orange `#d9622b` via neutral to teal `#14919b`, domain `[-0.6, 0, 0.6]`, clamped; opacity `max(0.25, min(1, n / 90))`; diagonal and `r: null` cells left empty. Rotated column labels, row labels on the left; clicking a row or column label (`.grid-label[data-ref]`) selects that circuit, whose row and column get class `selected`. Hover → tooltip as in Task 4. Legend below: colour ramp "opposite ← → alike" and "faded = few shared seasons". Fixed cell size (~22 px), so the SVG is wider than a phone; the `#chart` box gets `overflow-x: auto` in grid view.

Switching: toggle buttons and period select re-render, keep `circuit` if it exists in the new period (re-run `parseCircuitSelection` on the new params), update the URL.

- [ ] **Step 1: Write the failing e2e tests**

```ts
test('switches to the grid and back', async ({ page }) => {
  await page.goto('/circuits');
  await page.locator('#view-grid').click();
  await expect(page).toHaveURL(/view=grid/);
  expect(await page.locator('.grid-cell').count()).toBeGreaterThan(100);
  await page.locator('#view-network').click();
  await expect(page.locator('.circuit-node').first()).toBeVisible();
});
test('keeps the circuit when switching period if it exists there', async ({ page }) => {
  await page.goto('/circuits?view=grid&circuit=monza');
  await page.locator('#period').selectOption('2022');
  await expect(page).toHaveURL(/circuit=monza/);
  await page.goto('/circuits?circuit=vegas');
  await page.locator('#period').selectOption('2014-2021');
  await expect(page).not.toHaveURL(/circuit=/);
});
test('the grid scrolls inside its box on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/circuits?view=grid');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
```

- [ ] **Step 2: Run** `npm run build && npm run e2e -- tests/e2e/circuits.spec.ts` — Expected: new tests FAIL
- [ ] **Step 3: Implement** the grid module and switching.
- [ ] **Step 4: Run** `npm test && npm run e2e` — Expected: all PASS. Take a screenshot of both views for the PR.
- [ ] **Step 5: Commit** `feat: circuit similarity grid view`
