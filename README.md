# F1 data

Seventy-seven seasons of Formula 1, told through lap times, pit stops, points and grids.
An interactive data visualisation site built with [Astro](https://astro.build) and [D3](https://d3js.org),
from the full race history (1950–2026).

![Home page](docs/screenshots/home.png)

## Pages

| Page | What it shows |
| --- | --- |
| **Lap times** `/lap-times` | Every driver's lap times for a race, with pit stop and retirement markers and shaded safety car laps. Switch to *Gap to* a driver, or to *Positions* to follow the race story lap by lap. |
| **Team progression** `/team-progress` | How much race pace each team gained or lost relative to the field between two races. |
| **Pit stops** `/pit-stops` | Stationary time per team (the mechanics' work, not pit lane time), per race or across a season. |
| **Circuit similarity** `/circuits` | Which circuits suit the same teams: a network and a grid of tracks where teams tend to be strong or weak together. |
| **Championship** `/championship` | Drivers' and constructors' points through a season, with a round slider to replay it and a marker where the title was decided. |
| **Qualifying** `/qualifying` | Gaps to the fastest lap of the weekend, places gained or lost from qualifying, and season-long head-to-heads. |
| **Grid slot** `/grid` | How much pole position (or any grid slot) is worth at each circuit. |
| **Race forecast** `/forecast` | A forecast for the next Grand Prix: team pace, finishing order and win/podium chances, with ranges from the model's past errors. |
| **GOATS** `/goats` | All-time leaderboards: wins, win percentage, poles, DNFs and titles, for drivers or teams, over any year range. |

| Lap times | Championship | Circuit similarity |
| --- | --- | --- |
| ![Lap times](docs/screenshots/lap-times.png) | ![Championship](docs/screenshots/championship.png) | ![Circuit similarity](docs/screenshots/circuits.png) |

## Getting started

Requires Node.js 22.23 or later.

```sh
npm install
npm run dev        # builds the data, then starts the dev server
```

Open the URL Astro prints (usually http://localhost:4321).

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Preprocess the data and start the dev server. |
| `npm run build` | Preprocess the data and build the static site into `dist/`. |
| `npm run preview` | Serve the built site. |
| `npm run data` | Only preprocess the CSVs into JSON (`public/data/`). |
| `npm test` | Unit tests (Vitest). |
| `npm run e2e` | End-to-end tests (Playwright). |
| `npm run fetch:kaggle` | Download the latest race data CSVs from Kaggle (see below). |
| `npm run fetch:stops` | Fetch pit stop stationary times from OpenF1. |

## Data

The source data lives in [`csv/`](csv) as Ergast-style tables (races, results, lap times, pit stops,
qualifying, standings and so on). At build time `scripts/build-data.ts` turns them into small JSON
files per race and season in `public/data/`, so the pages load only what they show.

- **Race history**: the [Formula 1 race data](https://www.kaggle.com/datasets/jtrotman/formula-1-race-data)
  dataset on Kaggle. Refresh it with `npm run fetch:kaggle`, or pick another dataset with
  `npm run fetch:kaggle -- owner/dataset` (for example `binayas/f1-dataset`). Kaggle credentials are read from `KAGGLE_API_TOKEN`, `KAGGLE_USERNAME` + `KAGGLE_KEY` or `~/.kaggle/`
  (see the top of `scripts/fetch-kaggle.ts`).
- **Pit stop stationary times**: [OpenF1](https://openf1.org), available from the 2024 United States
  Grand Prix on. `npm run fetch:stops` writes `csv/stationary_stops.csv`; rerun it after each race.

Coverage varies by table: results go back to 1950, lap times to 1982, pit stops and qualifying to 1994,
and some races have gaps.

### How a few numbers are worked out

- **Race pace** is the median of a team's clean laps compared to the field median. Lap 1, pit in and
  out laps, safety car laps and laps slower than 107% of the driver's median are dropped. Differences
  are shown in milliseconds on a 90-second reference lap.
- **Safety car laps** are inferred: laps where the field median is more than 115% of normal pace.
- **Pit stop outliers** are stops above Q3 + 1.5 × IQR; a team's value is its median stop.

Design notes and specs for each page are in [`docs/superpowers/specs`](docs/superpowers/specs).

## Project structure

```
csv/              source data (CSV)
scripts/          data preprocessing and fetch scripts
src/pages/        one Astro page per visualisation
src/charts/       D3 chart code
src/lib/          data processing, models and stats
src/components/   shared UI
src/fonts/        local font provider (see src/fonts/README.md)
tests/unit/       Vitest unit tests
tests/e2e/        Playwright end-to-end tests
```

## Fonts

Body text uses Titillium Web (SIL Open Font License). Headings use the Formula1 typeface, which belongs
to Formula One and has no public licence: don't deploy this site publicly with it unless you have
permission. [`src/fonts/README.md`](src/fonts/README.md) explains how to drop it.

## Disclaimer

This is an unofficial fan project. It is not associated with Formula 1 or the FIA.
F1, FORMULA ONE and related marks are trademarks of Formula One Licensing B.V.
