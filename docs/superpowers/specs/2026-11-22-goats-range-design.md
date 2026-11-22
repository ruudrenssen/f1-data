# GOATS year range: design

Date: 2026-11-22 · Size: small change · Status: approved by Rudy 2026-11-22

## Intent
Rudy wants the GOATS leaderboards for a chosen span of seasons (e.g. the 1980s), still as a fun trivia board.

## Goals
- From and To year dropdowns above the boards, default 1950 and 2026 (first and last season in the data).
- Every board (wins, poles, DNFs, driver/team titles) counts only races/seasons inside the range. Ranks, top 10/25 cut-offs (ties kept), bar colour (team with most starts in the range) and the years/starts detail follow the range.
- Range kept in the URL: `/goats?from=1980&to=1999`. If From is set after To (or the reverse), the other dropdown moves to match.

## Non-goals
Presets (decades), sliders, per-start rates.

## Approaches
1. **Per-season counts, summed in the browser (picked).** One `goats.json` (~200 KB) with each driver's and team's counts per season; changing the range is instant.
2. Prebuilt files per range: 77×77 combinations, not feasible.
3. Ship raw results to the browser: much larger and duplicates the build logic.

## Rules (unchanged from the GOATS design)
Poles: qualifying P1 from 2003, grid P1 before. DNF: started, didn't reach the flag, not disqualified/excluded; non-starters (DNQ, DNPQ, withdrew, positionText W/F) are not starts. Titles only for completed seasons (2026 excluded until finished); team titles from 1958, so an earlier range shows "No team titles in this range."

## Left to the builder
Compact JSON shape, select styling (reuse site `select`).
