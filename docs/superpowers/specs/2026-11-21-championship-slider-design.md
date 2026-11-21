# Championship round slider and "title decided" marker — design (short)

Draft for Rudy's approval, 2026-11-21. Builds on `2026-11-15-championship-design.md`.

## Intent
Let you relive how a season unfolded by dragging through its rounds, and see the moment the title was decided.

## Goals
- A horizontal slider under the chart, from round 1 to the last race run. Dragging draws the lines up to that round.
- A "title decided" marker on the round after which the leader could no longer be caught, for drivers and constructors, from 1991 on.

## Non-goals
- A slider that crosses into the next season (every championship resets to zero, so it would be a different chart).
- Marking seasons before 1991 (best-results rules make "still catchable" unreliable). Their lines are left to the eye.
- Recomputing totals under other points systems.

## Approaches (Rudy picked 1)
1. **Points still available, taken from the results** (picked). For each round, the most points one driver (or team) could score there is read from the actual results, which covers fastest-lap points, sprints and the 2014 double points. Rounds not run yet use the season's normal maximum, plus a sprint where the calendar has one. Computed at build time into the season JSON.
2. Hand-written points rules per era. Exact on paper, but many hand-entered rules to keep in step with the data.
3. Hindsight: the round after which the champion was never passed again. Rejected: that marks taking the lead for good, not the title being decided.

## Design
- **Controls:** the season select and Drivers/Constructors toggle stay. The round slider and a play button sit under the chart; the label shows "Round 19 · Mexico".
- **Fixed frame (Claude's call):** the x-axis keeps the full calendar and the y-axis is scaled to the end of the season for the visible entries, so the lines grow into a still frame. The y-axis still rescales when chips change.
- **Line labels (Claude's call):** at each line's current end, showing points and position at the slider's round.
- **Play (Claude's call):** steps one round about every second, stops at the last run round; dragging or pressing again stops it.
- **Default:** the slider starts at the last run round, so the page opens as it does today.
- **Marker (Claude's call):** a vertical line at the deciding round with a label such as "VER champion". It appears once the slider reaches that round. No marker if the title is still open (e.g. 2026 so far).
- **Rule (Claude's call):** decided when the leader's lead is strictly bigger than the points still available, since equal points go to countback.
- **Max per round:** drivers = the highest points any driver gained that round (race + sprint); constructors = the highest any team gained that round.
- **URL:** the slider's round is kept in the URL alongside season, mode and entries; left out when it is the last run round.
- **Hover:** works as today, for rounds up to the slider.

## Left to the builder
- Exact URL parameter name, slider styling, and whether lines animate between rounds.
- Keyboard steps on the slider (native range input gives arrow keys for free).
