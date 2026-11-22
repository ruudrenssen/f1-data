# What a grid slot is worth: design

Date: 2026-11-22 · Size: project (new page) · Status: awaiting Rudy's approval

## Intent
Rudy wants to settle **"how much does pole really matter here"**, per circuit. Monaco and Monza should come out different. The page ranks circuits by how often the car starting from pole goes on to win (or reach the podium), and lets you open any circuit to see what every grid slot from 1 to 10 is worth there.

## Goals
- New nav tab **Grid slot** at `/grid`.
- Circuit ranking by pole win % (or pole podium %), with an uncertainty range per circuit.
- Drill-down per circuit: win % and podium % for slots 1–10 against the all-circuit curve, plus the furthest-back winner.
- Period picker, because the answer changes a lot by era (Monza pole win: 33% all-time, 59% since 2000, 38% since 2014).

## Non-goals
- Splitting pole's value into "track position" versus "fastest car anyway" (using race pace). A possible later step on top of this page.
- Predictions for a specific upcoming race.
- Driver- or team-level views; sprint races.

## Anti-goals
- Presenting luck as a pattern. A circuit with 10 races must not look as certain as one with 70. Thin numbers must look thin.

## Recon (2026-11-22, all races in results.csv)
- All circuits: pole wins 44%, P2 24%, P3 12%, P10 1%. Podium: P1 65%, P2 56%, P3 47%.
- Monaco: pole wins 47%, only 3 wins ever from behind P5. Monza: pole wins 34%, 13 wins from behind P5. Spa 11.
- Since 2000: average pole win 52%; Monaco 62% (26 races), Monza 59% (27), Silverstone 32% (28), Hungary 41% (27).
- Rough script numbers; treat as direction, not test targets.

## Approaches considered
1. **Circuit ranking with uncertainty bars + drill-down (picked by Rudy).** Answers the question at a glance; thin samples get wide bars.
2. Heatmap of circuits × grid slots. Everything at once, but most cells hold 0–3 cases, so noise dominates.
3. Ranking plus a "pole or just fastest car" split from race pace. Most honest answer to "really", but much more work; kept as a later step.

## Design
```
Grid slot    Period [Since 2000 ▾]   Measure [Win | Podium]

            how often pole wins     average 52% ┊
Monaco      (26)        ├──────●──────┤
Interlagos  (25)      ├──────●─────┤
Monza       (27)     ├──────●──────┤
...                              ┊
Silverstone (28) ├─────●─────┤
```
- **Rows:** one per circuit with at least **8 races** in the chosen period, sorted by the measured %, highest on top. Label = short circuit name (reuse `shortName()` from `src/lib/circuitSimilarity.ts`), with races counted in brackets.
- **Dot + bar:** the measured % and its 80% range (Wilson score interval, z ≈ 1.2816). Vertical dashed line = average over all races in the period (all circuits pooled, not average of circuit averages).
- **Stand-outs:** a circuit whose whole range lies above or below the average is drawn in full colour (above and below in two distinct colours); the rest are muted. A short legend explains this.
- **Measure toggle:** Win (finished P1) or Podium (finished P1–P3). Ranking, average and ranges switch together.
- **Periods:** All time (1950 on), Since 1983, Since 2000 (default), Since 2014. Each period includes the current season's completed races.
- **Selection in the URL** (`?period=2000&measure=win&circuit=monaco`), like the other pages.
- **Click/tap a circuit** opens a panel (below the ranking on phone, beside it on desktop):
  - Line chart, x = grid slot 1–10, y = %: this circuit's win % and podium % as solid lines, the all-circuit curves for the same period as dashed lines. Points with no starts at that slot are left out. Hover shows "P4 at Monza since 2000: 3 wins from 27 starts (likely range 5–21%)".
  - *(Claude's call, from the builder check)* Each circuit point gets a faint vertical whisker for its 80% Wilson range, so thin slots look thin, as in the ranking. No hiding or greying by count: the whiskers already carry it. The pooled dashed curves get no whiskers (they rest on hundreds of starts).
  - "Furthest back to win: P14, Lewis Hamilton, 2014 Hungary" (ties: most recent).
  - Panel header: circuit name and race count.
- Tooltip on a ranking row: "Pole won 16 of 26 races (62%), likely range 49–73%".
- Phone: rows full width, panel below; no horizontal scroll.

## Data rules
- **Starting slot = actual grid** (`results.grid`, after penalties), not qualifying position. `grid = 0` (pit lane) is left out of slot stats but the race still counts.
- **A race counts** once it has results. A race counts for slot k only if someone started from slot k.
- **Pole win % for a circuit** = races where the grid-1 car finished first / races with a grid-1 car. Podium: finished P1–P3 (`positionOrder` ≤ 3).
- **Circuit identity** = `circuitId` (Monaco is one circuit throughout, even though the layout changed). Layout changes are not modelled.
- **Shared drives** (1950s): if two results rows share grid 1 or both have position 1, count the race once per slot (a race is a win from pole if any grid-1 row finished first).
- Indy 500 rounds (1950–60) stay in the data, as on the GOATS page; with ≥8 races it may show in All time.

## Build
- Computed at build time: new `src/lib/gridSlot.ts` (unit-tested) called from `scripts/build-data.ts`, writing `public/data/grid.json`: per period, the all-circuit curves (slots 1–10: starts, wins, podiums) and per circuit the same counts plus furthest-back winner. Percentages and Wilson ranges computed in the page from counts (or in the lib; builder's choice, but the ranges must be unit-tested).
- New page `src/pages/grid.astro` with D3, styled like the existing charts; nav link "Grid slot" added after "Qualifying".
- Playwright e2e: page loads, switching period re-sorts, clicking a circuit opens the panel and updates the URL.

## Left to the builder
- Exact colours for above/below (from the existing palette), chart sizing, panel layout details, test fixtures.
