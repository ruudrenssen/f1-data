# F1 data visualisations — design

Date: 2026-11-12
Status: draft, awaiting review

## Goal

A static Astro site with two interactive D3 charts built from the Ergast-style CSVs in `./csv`:

1. **Lap times** — lap-by-lap times for selected drivers in one race, with pit stop and retirement markers.
2. **Team progression** — how much race pace each team gained or lost relative to the field between two races of a season.

Personal/portfolio project. No backend; all data is preprocessed at build time.

## Decisions

| Topic | Decision |
|---|---|
| Stack | Astro (pages, layout) + D3 (charts) + TypeScript. No UI framework. |
| Data delivery | Build-time script turns CSVs into small JSON files; pages fetch only what they need. |
| Data format | JSON (nested per race, typed numbers, no client-side joins). |
| "Performance" | Race pace: median of a team's clean laps vs the field median. |
| Cross-track comparison | Relative ratio, expressed as ms on a 90 000 ms reference lap. |
| Team colours | Taken from formula1.com for current teams, hard-coded in `teamColors.ts`; neutral fallback palette for historic teams. |
| Sharing | Chart selection lives in URL query parameters. |

## Project structure

```
f1 data/
├─ CONTEXT.md
├─ csv/                     # source data, untouched
├─ scripts/build-data.ts    # CSV → JSON
├─ src/
│  ├─ lib/pace.ts           # clean-lap filter + pace ratio (pure)
│  ├─ lib/teamColors.ts
│  ├─ charts/lapTimes.ts    # D3 rendering
│  ├─ charts/teamProgress.ts
│  ├─ layouts/Base.astro
│  └─ pages/
│     ├─ index.astro
│     ├─ lap-times.astro
│     └─ team-progress.astro
├─ public/data/             # generated, git-ignored
└─ tests/
```

`npm run predev` / `prebuild` run `scripts/build-data.ts`, so generated data is always fresh.

## Data pipeline

The script reads CSVs with `d3-dsv`, converts `\N` to `null`, and writes:

### `public/data/index.json`
```json
{ "seasons": [ { "year": 2024, "races": [ { "raceId": 1121, "round": 1, "name": "Bahrain Grand Prix", "date": "2024-03-02" } ] } ] }
```
Only races that have lap data are listed.

### `public/data/races/{raceId}.json`
```json
{
  "race": { "raceId": 1121, "year": 2024, "round": 1, "name": "Bahrain Grand Prix" },
  "drivers": [ { "driverId": 830, "code": "VER", "name": "Max Verstappen", "constructorId": 9, "team": "Red Bull" } ],
  "laps":    { "830": [ { "lap": 1, "ms": 97284, "position": 1 } ] },
  "pits":    [ { "driverId": 830, "stop": 1, "lap": 17, "durationMs": 23412 } ],
  "retirements": [ { "driverId": 4, "lap": 34, "status": "Hydraulics" } ],
  "neutralised": [ { "from": 53, "to": 56 } ]
}
```
- `drivers` and team come from `results.csv` for that race.
- `durationMs` is pit-lane duration from `pit_stops.csv` (`milliseconds`).
- A retirement is any result whose status is not `Finished` and not `+N Lap(s)`; its lap is `results.laps`.
- `neutralised` lists ranges of laps run under safety car, VSC or red flag (see "Safety car detection").

### `public/data/seasons/{year}.json`
```json
{ "races": [ { "raceId": 1121, "teams": [ { "constructorId": 9, "team": "Red Bull", "ratio": 0.9962 } ] } ] }
```
`ratio = teamCleanMedian / fieldCleanMedian`. A team without clean laps at a race gets `ratio: null`.

## Safety car detection (`src/lib/neutralised.ts`)

The CSVs have no safety car flags, so neutralised laps are inferred field-wide:

- Race baseline = median over laps of the per-lap field median lap time.
- A lap (other than lap 1) is **neutralised** when the field median for that lap is more than 115% of the baseline.
- Consecutive neutralised laps are merged into ranges.

This cannot tell a safety car from a VSC or a red flag; all three are treated as "neutralised". Spot check on the real data: 2021 Abu Dhabi flags lap 36 (VSC) and laps 53–56 (SC); 2023 Australia flags its SC and red-flag periods. The threshold is a constant so it can be tuned.

## Pace calculation (`src/lib/pace.ts`)

Clean laps for a driver in a race exclude:
- lap 1
- neutralised laps (safety car / VSC / red flag), plus the first lap after each neutralised range (restart lap)
- pit-in laps (the lap of a pit stop) and pit-out laps (the lap after)
- any remaining lap slower than 107% of that driver's median lap (traffic, damage, spins)

Team clean median = median of both drivers' clean laps pooled.
Field clean median = median of all drivers' clean laps.

Progression between race A (from) and race B (to):

```
gainMs = (ratioA − ratioB) × 90 000
```
Positive = gained pace relative to the field.

## Lap times page — `/lap-times`

- URL: `?season=2024&race=1121&drivers=VER,NOR`
- Controls: season dropdown, race dropdown, driver chips coloured by team.
- Chart: one line per selected driver. x = lap number, y = lap time formatted `m:ss.sss`.
- Teammates share the team colour; the second driver is drawn dashed.
- Neutralised laps are painted as a shaded band behind the lines across the full chart height, labelled "SC / VSC" at the top.
- y-axis capped at ~110% of the field median lap; slower laps are pinned to the top edge with a ▲ marker.
- Pit stop marker: dot on the line at the pit lap, label with duration (e.g. "23.4s").
- Retirement marker: ✕ at the driver's last lap, label with the reason (e.g. "Hydraulics").
- With more than 4 drivers selected, marker labels show on hover only; markers always render.
- Hover tooltip: driver, lap, lap time, position.

## Team progression page — `/team-progress`

- URL: `?season=2024&from=1121&to=1130`
- Controls: season dropdown, "from" race and "to" race dropdowns.
- Chart: diverging horizontal bars. y = teams sorted by gain, lowest first (biggest loss on top, biggest gain at the bottom). x = ms gained/lost on a 90 s reference lap, zero centred. Gains right, losses left. Bars in team colour, labelled e.g. "+312 ms".
- Subtitle: "Relative to the field — a team can get faster and still show a loss."
- Teams not present in both races are omitted and listed in a note below the chart.
- Teams with `ratio: null` in either race show "no data" instead of a bar.
- Footnote: laps behind the safety car / VSC are excluded; wet races can still skew the numbers.

## Site shell

- `index.astro`: short intro and links to both charts.
- `Base.astro`: shared layout and nav.
- Invalid or missing URL parameters fall back to the latest race (or the last two races) with data.
- A failed data fetch shows a visible message in the chart area.

## Testing

- Vitest unit tests for `neutralised.ts` (2021 Abu Dhabi laps 53–56 detected) and `pace.ts` (clean-lap filter, medians, ratio, null handling) and the retirement classification, using a couple of known races.
- Playwright smoke tests: open a known race on each page and assert lines/bars and markers render.

## Repository

The folder is not a git repo yet. Run `git init`; `.gitignore` covers `node_modules/`, `dist/`, `.astro/`, `public/data/`, `.DS_Store`.

## Out of scope

- Detecting wet races automatically.
- Distinguishing safety car from VSC or red flag (would need an external source such as race control messages).
- Qualifying-based or results-based performance metrics.
- Historic team colours beyond the fallback palette.
- Any backend or database.
