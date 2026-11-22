# GOATS page: design

Date: 2026-11-22 · Size: small change · Status: awaiting Rudy's approval

## Intent
A fun trivia board to browse: all-time leaderboards over every season in the data (1950 on). Not an attempt to settle who is the greatest, so raw counts, no era adjustment.

## Goals
- New nav tab **GOATS** at `/goats`.
- Four boards: most race wins (drivers), most pole positions (drivers), most DNFs (drivers), most championships (drivers and teams, toggle).

## Non-goals
- Per-start rates, era normalisation, career timelines ("race to the record"), sprint stats, team lineage merging (Brawn and Mercedes stay separate teams).

## Approaches
1. **Four boards on one page (picked by Rudy).** Ranked bar lists side by side, everything at a glance. Cheapest, fits browsing.
2. One big chart with a stat picker. Roomier, but only one list visible at a time.
3. Race to the record: cumulative career lines. Most fun to watch, much more work, poor fit for titles and DNFs.

## Design
```
GOATS
┌ Race wins ───────────┐ ┌ Pole positions ──────┐
│ 1 Hamilton   ███ 106 │ │ 1 Hamilton   ███ 108 │
│ 2 Schumacher ██▌  91 │ │ 2 ...                │
│ ... top 10           │ │                      │
│ [Show more]          │ │ [Show more]          │
└──────────────────────┘ └──────────────────────┘
┌ Championships [Drivers|Teams] ┐ ┌ DNFs ─────────┐
```
- Two columns on desktop, one on phone. Top 10 per board, "Show more" expands to top 25.
- Each bar in the colour of the team the driver started most races for (existing `teamColors.ts` plus fallback palette); team bars in their own colour. Hover/tap shows years active and number of starts.
- Ties share a rank.

## Data rules (agreed)
- **Wins:** results with finishing position 1. Shared drives in the 1950s count for both drivers. Indy 500 rounds (1950–60) count, as they are in the data.
- **Poles:** qualifying P1 from 2003 on (complete from then); before 2003, started from P1 (grid = 1). Noted on the page.
- **Championships:** P1 in final standings of a completed season. Drivers from 1950, teams from 1958. A season counts only once every race on its calendar has results (so 2026 counts after Abu Dhabi).
- **DNFs:** started but did not reach the flag (any status other than Finished or "+N Laps"). Excludes did not qualify / prequalify, withdrew, disqualified, and drivers who did not start.

## Build
- Computed at build time in `scripts/build-data.ts` into `public/data/goats.json` (a `src/lib/goats.ts` module with unit tests), like the other pages.

## Left to the builder
- Exact board styling within the existing chart CSS; status-id list for "did not start" style statuses; test fixtures.
