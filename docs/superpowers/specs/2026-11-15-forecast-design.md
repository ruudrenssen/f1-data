# Race forecast — design

Date: 2026-11-15
Status: approved by Rudy on 2026-11-15

## Intent

Rudy wants to see a forecast for a GP that hasn't happened yet: how each team and driver should do there, based on what the site already knows. Championship forecasts are for later.

The same forecast can be run for any past GP, using only the races before it. That shows how good the forecast is (forecast next to the actual result), and keeps the page useful after the last race of a season.

## Goals

- Pick a GP, see a forecast for it, in three tabs:
  1. **Team pace**: expected race pace per team, as ms on a 90 s lap vs the field (same unit as team progression).
  2. **Finishing order**: predicted order of the drivers.
  3. **Chances**: each driver's chance to win, finish on the podium, and score points.
- Default to the next GP of the current season that hasn't been run (today: Las Vegas 2026).
- For past GPs, show the actual result next to the forecast, and how far off it was.
- Show circuit similarity's effect separately, so you can see what it adds.

## Non-goals

- Championship forecasts (later).
- Using qualifying or the starting grid of the GP itself (possible later: the backtest says the grid raises "winner right" from 48% to 55%).
- Sprint races, weather, penalties, driver changes announced for the GP.

## Anti-goals

- Numbers that look more certain than the track record allows. The ranges and percentages must come from how wrong past forecasts were, not from a guess.

## What the backtest showed (2026-11-15)

Rough scripts (not in the repo) forecast each race from 2014 to 2026 from round 4 onward, using only the earlier races of that season:

| Method (team pace) | Avg error 2014–21 | 2022–26 | 2026 only |
|---|---|---|---|
| No information (everyone = field) | 777 ms | 668 ms | 1023 ms |
| Season median so far | 379 ms | 357 ms | 420 ms |
| Recent races weighted more | 386 ms | 355 ms | 410 ms |
| Recent + circuit nudge | 392 ms (weight 0.5) | 366 ms (weight 0.5) | 408 ms (weight 0.15) |

- Current form does almost all the work. In 2026 (new rules, fast development) weighting recent races helps.
- Circuit similarity adds about 1% at best and hurts with a big weight. The team's own history at the same circuit doesn't help.
- Driver order (team pace, then who usually beats their teammate): rank correlation 0.68 with the result, winner right 48% (2022–26). About 1.5 cars per race don't finish.

Treat these numbers as direction, not test targets.

## Approaches considered

1. **Form plus a small circuit nudge, both shown** (chosen). The forecast is current form; a marker shows how far circuit similarity moves it.
2. **Form only.** Just as accurate, simpler, but drops the circuit idea Rudy started from.

Rudy asked for all three outputs as tabs and left the method to Claude: approach 1.

## The model

All computed at build time, per season from 2014 (the first season with circuit similarity data) to the current one, for every round from round 4 on. Earlier rounds show "Not enough races yet this season".

Inputs for a forecast of round *k* of season *Y*: the races of season *Y* before round *k* that have lap data. For rounds not run yet, that is every race run so far, so Las Vegas, Qatar and Abu Dhabi share the same form and differ only in the circuit nudge.

### Team pace

Per team, per earlier race: the existing `teamRatios()` value (team clean-lap median / field median), dropped if more than 5% off the field (same rule as circuit similarity).

- **Form** = weighted mean of the team's ratios, weight 0.75^(races ago), newest race weight 1. Needs at least 3 races for the team, otherwise the team gets no forecast.
- **Circuit nudge** = 0.15 × the weighted mean of the team's residuals (ratio minus the team's season median so far) at this season's earlier circuits, weighted by `r` between that circuit and the target circuit, using only circuits with `r > 0.1`. `r` comes from the 2014–2025 period of `circuits.json`. No similar circuit → nudge 0.
- **Forecast** = form + nudge, shown in ms on a 90 s lap vs the field (negative = faster), like team progression.
- **Range** (80%): the forecast plus the 10th to 90th percentile of past forecast errors (actual minus forecast, all teams). *Claude's call*, to keep past forecasts honest: the error pool uses **only races before the target GP**, from the same rules era (2014–21, 2022–25, 2026+). If that gives fewer than 100 errors, it is topped up with the most recent errors from before the era began. To have errors for 2014 and the start of each era, the backtest itself runs on every season with lap data, even though the page only shows forecasts from 2014. One range for all teams, not per team, because per-team samples are small.

Known limitation: for past seasons the similarity matrix includes that season itself, so the nudge looks slightly better than it really is. Note this in the page's explanation text.

### Finishing order

- Drivers: those who drove for each team in the most recent race used for the forecast.
- Teams are ordered by forecast pace. Within a team, the driver who finished ahead of their teammate more often this season goes first (tie: better championship position).

### Chances

Monte Carlo, 10 000 runs per GP, seeded so the build is deterministic.

Per run:
- Each team's pace = forecast + an error drawn from the same error pool as the range (only races before the target GP).
- Each driver gets an extra error for the teammate split. *Builder's call* on its spread, as long as the calibration check below passes; a sensible start is the spread of within-team pace differences in the data.
- Each driver retires with probability equal to the field's retirement rate over the previous 12 months (about 7%). Same rate for everyone (per-team rates are too noisy).
- Drivers are ranked by pace; retirements go to the back.

Output per driver: chance of winning, podium (top 3), points (top 10).

**Calibration check** (unit test or build check over the backtest, out of sample by construction): group all backtested drivers by forecast win chance (e.g. 0–10%, 10–30%, 30–60%, 60%+). The actual share of wins in each group must be within a tolerance of the group's average chance that allows for the group's sample size (builder's call on the exact test). Same for podium. This is what keeps the percentages honest.

## Data file

`public/data/forecast/{year}.json`, built by `scripts/build-data.ts` from a new pure module `src/lib/forecast.ts` (unit tested):

```json
{
  "year": 2026,
  "rounds": [{
    "raceId": 1189, "round": 21, "name": "Las Vegas Grand Prix", "circuitId": 80,
    "done": false, "basedOn": 20,
    "similar": [{ "name": "Baku", "r": 0.49 }],
    "teams": [{ "constructorId": 131, "constructorRef": "mercedes", "team": "Mercedes",
                "formMs": -420, "nudgeMs": -30, "lowMs": -900, "highMs": 60, "actualMs": null }],
    "drivers": [{ "driverId": 863, "code": "ANT", "constructorRef": "mercedes",
                  "predicted": 1, "actual": null, "win": 0.31, "podium": 0.72, "points": 0.92 }]
  }],
  "accuracy": { "teamErrorMs": 410, "baselineErrorMs": 1023, "winnerRight": 0.48 }
}
```

`accuracy` summarises the season's past forecasts (average team error, the "no information" baseline, how often the predicted winner won). Exact shape is the builder's call.

## Page — `/forecast`

Nav label and home page entry: "Race forecast". URL: `?season=2026&race=1189&tab=pace|order|chances`. Invalid values fall back to the default: the next unrun GP of the current season, or its last GP once the season is over, on the Team pace tab.

### Controls
- Season select (2014 onward, newest first) and GP select (all rounds, unrun ones marked "upcoming").
- Tabs: **Team pace** | **Finishing order** | **Chances**.
- One line under the controls: "Based on 20 races of 2026, recent races count more. Tracks most like Las Vegas: Baku, Monza."

### Team pace tab
```
              faster ◄── field ──► slower
Mercedes      ████████|──┤            −0.42 s
Ferrari         ██████ |─┤             −0.30 s
...
```
- Horizontal bars per team, fastest on top, zero = field, team colours.
- Bar = form. A small marker shows where the circuit nudge moves it (the forecast). A thin line shows the 80% range.
- Past GP: a dot for the actual value, and the error in the tooltip.

### Finishing order tab
- Two columns: forecast order and (past GPs) actual order, with lines connecting each driver's positions, so big misses stand out. Upcoming GPs show only the forecast column. Team colours, teammate dashed as elsewhere.

### Chances tab
- Table per driver, sorted by win chance: win, podium, points, each as a percentage with a small bar. Past GP: the actual result next to it.
- Chances under 1% show as "<1%".

### Below every tab
- Accuracy line for the season so far, e.g. "This season, team forecasts were off by 0.41 s per lap on average (0.99 s without any information). The predicted winner won 9 of 17 times."
- Short explanation of the method, including that wet races and retirements make single races unpredictable.

## Left to the builder

- Exact chart layout, sizes, tooltip content, mobile layout.
- How drivers who changed teams mid-season are handled in the head-to-head count.
- The teammate-split spread in the simulation (within the calibration check).
- Whether the decay (0.75) and nudge weight (0.15) are exported constants; keep them easy to change.
