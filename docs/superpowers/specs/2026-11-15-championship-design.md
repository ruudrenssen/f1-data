# Championship chart — design (short)

Approved by Rudy on 2026-11-15.

## Intent
A page that shows how a season's championship played out: each driver's (or constructor's) running points total, race by race. By default it tells the story of the title fight; you can switch entries on and off to focus on the midfield instead.

## Goals
- Season select box and a Drivers/Constructors toggle.
- x-axis: the season's full calendar, one tick per GP. Rounds not run yet are left empty (2026: rounds 21–23).
- y-axis: running points total.
- Show/hide each driver or team.

## Non-goals
- Projections or "still mathematically in contention" calculations.
- Recomputing totals under a different points system. The official standings are used as they are.

## Constraints and data facts
- Source: `csv/driver_standings.csv` (1950+) and `csv/constructor_standings.csv` (1958+). They hold the running total after every race.
- Sprint points are included in the totals, so a sprint weekend is one bigger step at that GP.
- Before 1991 only a driver's best results counted, so the official total can stay flat after a points finish. That's expected.
- Seasons before 1958 have no constructors' championship: the toggle is disabled there (builder's call how to show that).
- This page covers seasons from 1950, wider than the other pages (which start where lap times start). The season list comes from the standings, not from the existing `index.json` race list.

## Approaches
1. **Chips under the chart, reusing the lap times page pattern** (picked). Same click-to-toggle chips, same team colours, same dashed line for the second driver of a team.
2. Click lines or an in-chart legend. Rejected: a second way of doing what the chips already do, and the small lines at the bottom are hard to hit.

One sensible way, so Rudy approved approach 1 together with the design.

## Design
- **Page:** `/championship`, linked from the home page like the other charts.
- **Controls:** season select (newest first), Drivers/Constructors toggle.
- **Chips:** one per entry, sorted by championship position in the latest standings of that season, in team colours. *Claude's call:* the top 3 are on by default, the rest off.
- **Lines:** step from round to round (cumulative points). Second driver of a team is dashed (as on the lap chart). Name label at the end of each line.
- **y-axis:** *Claude's call:* rescales to the lines that are switched on, so hiding the leaders lets the midfield fill the chart.
- **Hover:** hovering a round shows each visible entry's points and position at that round.
- **URL:** season, mode and the selected entries are kept in the URL, like the other pages.
- **Data:** preprocessed at build time into JSON per season (e.g. `public/data/championship/{year}.json`): the calendar (all rounds, run or not) plus per-entry points/position by round.

## Left to the builder
- Line shape (straight or stepped) and label collision handling.
- How a driver who changed teams mid-season is coloured (suggest: team at their latest race).
- Exact URL parameter names, and how drivers are identified in the URL.
