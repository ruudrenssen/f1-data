# Circuit similarity — design

Date: 2026-11-13
Status: awaiting Rudy's approval

## Intent

Some circuits reward the same kind of car. A team that is strong at Monza tends to be strong at Baku, and weak at Hungary or Zandvoort. Rudy wants a big-picture view of these **circuit families**: which circuits rank the teams in a similar order, and which in the opposite order.

Projections ("who should do well this Sunday, given the circuits most like it") are a later stage and out of scope here, but the data built for this page should be reusable for that.

## Goals

- Show which circuits form families, at a glance (network view, the default).
- Let a curious viewer check any pair exactly (grid view).
- Be honest about uncertainty: newer circuits (Las Vegas: 3 races with data, Zandvoort: 5 since 2014) rest on few data points, and most links are weak (|r| < 0.3).
- Let the viewer pick an era, since the 2022 rule change may have reshuffled the families.

## Non-goals

- Predictions for upcoming races.
- Explaining *why* circuits are similar (layout features, speed, downforce).
- Driver-level similarity. Everything is per team.

## Anti-goals

- A chart that presents noise as a strong pattern. Weak and thinly supported links must look weak.

## What was learned from the data (recon, 2026-11-13)

Measured on team-seasons since 2014, see "Similarity measure" below:

- Race pace: Baku–Las Vegas +0.49, Monza–Las Vegas +0.25, Monza–Baku +0.23, Monza–Zandvoort −0.57, Zandvoort–Hungary +0.35.
- Qualifying alone gives Vegas the opposite sign to race pace (cold Saturday night).
- Stability check (correlate the circuit-pair matrix from even seasons with the one from odd seasons): qualifying alone 0.08, race pace alone 0.13, both averaged 0.25. So the combined measure is used; only the stronger links repeat.

Mockups from that recon: `2026-11-13-circuit-similarity-grid.png` (grid) and `2026-11-13-circuit-similarity-network.png` (network), next to this document.

The recon scripts were rougher than the pipeline below (qualifying and race pace measured against the fastest team rather than the field median, races counted from `races.csv` including 2026 races without data). Treat the numbers above as direction, not exact test targets.

## Approaches considered

1. **Similarity grid** — every circuit on both axes, cell colour = similarity, cluster-ordered. Most honest and exact, but overwhelming with ~28 circuits.
2. **Circuit map** (2D layout, close = similar) — intuitive overview, but with links this weak the layout is fuzzy and distances are partly an artefact of the projection. Dropped.
3. **Network** — circuits as nodes, lines only for strong links. Cleanest picture of families, depends on the link cut-off.
4. **Calmer grid** (half grid, dots sized by strength, weak links hidden) — mocked up, Rudy preferred the original grid.

**Chosen (Rudy):** network as the default view, with a toggle to the original full grid.

## Similarity measure

Per race, per team, two numbers (both as ratios to the field, consistent with the existing `teamRatios`):

- **Race pace ratio**: existing `teamRatios()` from `src/lib/pace.ts` (team clean-lap median / field clean-lap median; lap 1, pit in/out laps, neutralised + restart laps and >107% laps excluded).
- **Qualifying ratio**: team's best qualifying lap of the session (min over both drivers, over Q1/Q2/Q3) / median of all teams' best laps at that race.

Steps:

1. Drop a team's value at a race if it is more than 5% off the field (wet sessions, broken cars). Builder may tune this constant.
2. **Remove the team's season level**: for each (team, season), subtract the median of that team's values over the season. What remains says "this team was relatively stronger or weaker here than its own average that year". Do this for race and qualifying separately.
3. Combined value per (circuit, season, team) = mean of the race and qualifying residuals. If only one exists, use that one.
4. For each pair of circuits, collect the (season, team) keys present at both, and compute the Pearson correlation. Store `r` and `n` (number of shared team-seasons). If `n < 15`, store `r: null`.
5. A circuit is identified by `circuitId` (so the Nürburgring 2020 race and others with a different name map correctly). A circuit is included in a period if it hosted at least 3 races **with lap data** in that period (so Las Vegas, 2023–2025, is included). The `n ≥ 15` rule already blanks out pairs with too little overlap. *(Claude's call.)*
6. A circuit that hosted two races in one season (2020: Red Bull Ring, Silverstone, Bahrain) gets the mean of the two values per team for that season. *(Claude's call.)*
7. Circuits are kept apart by `circuitId` (Madrid is not Barcelona).

Sprint races are not used; only the main race and its qualifying.

## Periods

Three presets, computed at build time. **2026 is left out of every period** (Rudy's decision): it runs under a new rule set and has too few races to say anything yet. Revisit once 2026 and later seasons have accumulated.

| id | label | seasons |
|---|---|---|
| `2014` (default) | 2014–2025 | 2014 – 2025 |
| `2014-2021` | Hybrid era, 2014–2021 | 2014 – 2021 |
| `2022` | Ground-effect era, 2022–2025 | 2022 – 2025 |

The last season is a single constant (`LAST_SEASON = 2025`) so it is easy to move later. Madrid (2026 only) therefore does not appear.

## Data file

Generated by `scripts/build-data.ts` (new pure module `src/lib/circuitSimilarity.ts`, unit tested):

`public/data/circuits.json`
```json
{
  "periods": [
    {
      "id": "2014", "label": "2014–2025", "from": 2014, "to": 2025,
      "circuits": [ { "circuitId": 14, "ref": "monza", "name": "Monza", "races": 13 } ],
      "order": [3, 0, 7],
      "r": [[1, 0.38, null]],
      "n": [[130, 100, 4]]
    }
  ]
}
```
- `r` and `n` are square matrices in the order of `circuits`.
- `order` is the cluster order for the grid (average-linkage hierarchical clustering on distance `1 − r`, treating `null` as 0), so families form blocks.
- `name` is a short display name (e.g. "Hungary", "Singapore", "Abu Dhabi", "Red Bull Ring"), from a small mapping with `circuits.csv` `location` as fallback.

## Page — `/circuits`

Nav label: "Circuit similarity". URL: `?view=network|grid&period=2014|2014-2021|2022&circuit=monza`. Invalid values fall back to the defaults (network, 2014, nothing selected).

### Controls (top of the page)
- View toggle: **Network** (default) | **Grid**.
- Period picker with the three presets.
- One-line explanation: "Circuits are linked when teams tend to be strong or weak at both in the same season."

### Network view (default)
- One node per circuit, labelled with its name.
- A line between two circuits when `r ≥ 0.3` and `n ≥ 15`. Line thickness by `r`. Only positive links are drawn.
- Links with few shared team-seasons (`n < 60`) are drawn dashed, so thinly supported clusters (e.g. Zandvoort–Paul Ricard) read as tentative.
- Force layout (d3-force), run to a fixed number of ticks before drawing so it does not wobble; same input gives the same picture (seed the initial positions deterministically, e.g. from the cluster order on a circle).
- Circuits without any link still show, placed around the edge.
- Hover a link: tooltip with both names, `r`, and the number of shared seasons.

### Grid view
- As in mockup `2026-11-13-circuit-similarity-grid.png`: full square grid, circuits in cluster `order` on both axes, rotated column labels.
- Cell colour: diverging scale, teal = alike, neutral at 0, orange = opposite, clamped at ±0.6.
- Cell opacity by `n` (faded when few shared team-seasons, minimum ~0.25). `r: null` cells are empty.
- Hover a cell: tooltip with both names, `r`, `n`.
- Legend below: colour scale and "faded = few shared seasons".

### Selecting a circuit (both views)
- Click a circuit (node, or row/column label) to select it; the URL gets `circuit=<ref>`. Click again or press Escape to clear.
- Network: the selected circuit and its links are highlighted, the rest dimmed.
- Grid: its row and column are highlighted.
- A side panel (below the chart on narrow screens) lists the selected circuit's 5 most similar and 5 most opposite circuits with `r`, ignoring `r: null`.

## Testing

- Vitest for `circuitSimilarity.ts`: season-level removal, combining race and qualifying, correlation with `n` and the `n < 15` null rule, cluster order, period filtering. Use small synthetic inputs plus sanity checks on real data that only assert signs: Monza–Baku positive, Monza–Zandvoort negative in the 2014 period.
- Playwright smoke test: `/circuits` renders network nodes and links; switching to grid renders cells; selecting Monza shows the ranked list.

## Left to the builder

- Exact force parameters, node sizes, colours within the existing site style.
- Short-name mapping for circuits.
- Tooltip and panel styling.
- Whether the panel sits beside or below the chart at a given width.
