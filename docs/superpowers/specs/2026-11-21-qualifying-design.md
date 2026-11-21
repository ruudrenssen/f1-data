# Qualifying page — design

Approved by Rudy on 2026-11-21.

## Intent
Rudy wants to look at qualifying in three ways:
1. Just see the qualifying result of a race: the order, the times and the gaps.
2. See who is the best and worst qualifier in a season, and by what margin.
3. See who gains or loses the most places from qualifying to the finish.

## Goals
- A new page `/qualifying`, linked from the site nav and the home page like the other charts.
- A season select shared by two tabs, **Race** and **Season**.
- Race tab: one GP's qualifying order with the gap to pole, plus places gained or lost by the finish.
- Season tab: drivers or teams ranked by average gap to pole, and by average places gained per finish.

## Non-goals
- Comparing drivers with their teammate. Rudy chose gap to pole as the meaning of "best qualifier", for drivers and teams alike.
- Places gained measured from the starting grid. Rudy decided: count from the qualifying result. Grid penalties are often strategic, and the outliers that causes are accepted.
- Sprint qualifying or sprint results. Only the Grand Prix qualifying and the Grand Prix result are used.
- Lap-by-lap position changes. That's the lap times page's job.

## Anti-goals
- A ranking that looks precise when the data is thin (see coverage below).
- A "gap to pole" that compares laps from different sessions without saying so.

## Constraints and data facts
- Source: `csv/qualifying.csv` (position, q1, q2, q3 per driver), `csv/results.csv` (finishing position), `csv/races.csv`, `csv/drivers.csv`, `csv/constructors.csv`.
- Coverage: 1994–2026. **1996–2002 is mostly missing** (1 to 10 races per season out of 16–17; 2001 has just 1). Complete from 2003 on. 2026 has 20 of 23 races so far.
- Format: one time per driver before 2006 (`q1` only; 2005 has some `q2`). Knockout Q1/Q2/Q3 from 2006, so drivers knocked out early have no Q3 time.
- 65 result rows have no qualifying row in races that otherwise have qualifying (driver set no time or was excluded).
- There's no race with qualifying but no result in the data today, but the latest round can be in that state after a data refresh.
- Times parse with the existing `parseQualiTime` in `src/lib/circuitSimilarity.ts` ("1:26.572" → 86572 ms). Move it somewhere shared.

## Approaches
1. **One new Qualifying page with tabs** (picked by Rudy). Same pattern as the Race forecast page: one season picker, Race and Season tabs. All three of Rudy's questions are about the same session, so one picker serves them all.
2. Spread it over the existing pages: qualifying gaps on the lap times page, the season ranking on the championship page. Rejected: "just see qualifying" becomes a hunt across two pages, and both pages get busier.
3. Three separate pages, one per question. Rejected: the season and GP pickers get repeated, and going from "who gained most this season" to that race takes a reload.

## Design

### Controls
- Season select (newest first), seasons that have any qualifying data.
- Tabs: Race | Season. Race is the default.
- Race tab only: a GP select. *Claude's call:* defaults to the latest round with qualifying data.
- Season tab only: Drivers | Teams toggle.
- Season, tab, GP and mode go in the URL, like the other pages.
- For seasons with incomplete qualifying data (1994, 1996–2002, the current season), a note says "Qualifying data for N of M races". The GP select only lists races that have qualifying data.
- *Claude's call:* when fewer than half of a season's races have qualifying data (1996–2002), the Season tab still shows the rankings but every bar is faded and the note is shown as a warning above the charts ("Only N of M races, so this ranking says little").

### Race tab
One row per driver in qualifying order:

```
 1 VER  1:29.708              ▲0
 2 NOR  ▇ +0.084              ▼1
 3 LEC  ▇▇▇ +0.211            ▲1
 ...                    — out in Q2 —
11 ALB  ▇▇▇▇▇▇▇▇ +0.702        ▲4
 ...                    — out in Q1 —
18 SAR  ▇▇▇▇▇▇▇▇▇▇▇ +1.114    DNF
```

- Position, driver code, and a horizontal bar for the gap, in team colour. Gaps are in real seconds.
- **Gap = the driver's best lap from any session they ran minus the fastest lap anyone set in that qualifying, in any session** (decided with Rudy). Gaps are never negative. In 64 races a Q1 or Q2 lap beat the pole lap (mostly 2006–2009, when Q3 ran on race fuel), so there the pole-sitter shows a small gap. A Q1 lap can be slower than a Q3 lap just because the track got faster; that's accepted.
- The driver who set the fastest lap shows that lap time instead of a bar.
- Thin divider lines with "out in Q1" / "out in Q2" labels where the field was cut (2006 on). The cut comes from which sessions a driver has a time in. *Claude's call:* rows stay in official position order; where a deleted time or exclusion puts a driver out of session order (e.g. 2024 Azerbaijan P20 has a Q2 time), the divider sits at the official cut position (after P10 / P15–16 as that season used) and that row gets a small "Q2" tag instead.
- *Claude's call:* qualifying position is the `position` column in `qualifying.csv`, the official result including deleted times and exclusions. It's not recomputed from lap times.
- Right-hand column: places gained or lost from qualifying position to finishing position (▲ gained, ▼ lost, 0 same). Drivers who weren't classified show "DNF" (or the result status). If the race has no result yet, the column shows "—".
- Hover a row: Q1, Q2 and Q3 times (where present), finishing position.
- Drivers with no qualifying time: listed at the bottom with "no time" and no bar.

### Season tab
Drivers | Teams toggle, then two charts, each a ranked list of horizontal bars:

```
Average gap to fastest lap (median, ms on a 90 s lap)
VER  ▇▇ 112
NOR  ▇▇▇ 168
...
STR  ▇▇▇▇▇▇▇▇▇▇ 902

Places gained per race (finishers only)
OCO  ▇▇▇▇ +2.4
...
PER        −1.8 ▇▇▇
```

**Average gap to pole**
- Per race: gap as a fraction of the fastest lap (`best / fastest − 1`), so long and short tracks weigh the same. Season value: **median** over the races the driver/team took part in (Rudy chose median over average on 2026-11-21: wet or red-flagged sessions put single gaps at 12–15 s on a 90 s lap, which would dominate an average). Shown as ms on a 90 s reference lap, like the team progression page.
- Best on top, worst at the bottom.
- *Claude's call:* a team's value per race is its **faster car**, so one bad session from the second driver doesn't sink the team.
- *Claude's call:* drivers or teams in fewer than a third of the season's races with qualifying data (stand-ins, mid-season changes) are drawn faded and sorted to the bottom, below the full-time entries.
- Hover: number of races, best and worst single gap.

**Places gained per race**
- Per race: qualifying position minus finishing position, for classified finishers only.
- *Claude's call:* season value = **average per finish**, so a driver with many DNFs isn't penalised by having fewer races to gain in. Total and number of finishes in the hover.
- Diverging bars from zero, biggest gain on top, biggest loss at the bottom.
- Teams: average over both cars' finishes.
- Same fading rule as above.

### Data
Preprocessed at build time like the other pages:
- `public/data/qualifying/index.json`: seasons, and per season the races with qualifying data (raceId, round, name) plus total race count.
- `public/data/qualifying/{year}.json`: per race the rows (driver, team, position, q1/q2/q3 ms, best ms, gap ms, session knocked out in, finish position or status), plus the season aggregates for drivers and teams.
- Added to `scripts/build-data.ts` and `src/lib/data.ts` the same way as championship and forecast.

## Left to the builder
- Exact URL parameter names.
- Bar scale on the Race tab when a backmarker is several seconds off (e.g. cap the axis and mark the overflow).
- How a driver who changed teams mid-season is coloured on the Season tab (suggest: team at their latest race, as on the championship page).
- Label and tooltip placement, and the phone layout (rows must stay readable at 360 px wide).
- Tests in the existing unit/e2e style: gap and knockout derivation, places gained with DNFs and missing quali rows, season aggregates and the fading rule.
