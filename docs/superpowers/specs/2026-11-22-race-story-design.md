# Race story: Positions mode on the lap times chart (short design)

Date: 2026-11-22 · Status: draft, awaiting Rudy's approval

## Intent

Show the story of one race in places, not seconds: every driver's running position on every lap, drawn as crossing lines, so overtakes, pit cycle reshuffles and safety car shuffles are visible at a glance. Complements the gap view, which tells the same race in seconds (how close fights were) but makes "who passed whom" hard to read.

## Decided by Rudy

- It is a **third mode of the existing lap times chart** (`/lap-times`), not a new page.
- **Whole field always drawn**: selected drivers in team colour (dashed for second driver, as now), everyone else as thin grey lines. The chips choose who stands out.

## Approaches considered

1. Selected drivers only (like the other modes): clean, but lines float with gaps, so you can't see who they passed.
2. **Whole field, selected highlighted, rest grey (picked)**: every overtake and reshuffle visible, chips still useful.
3. Whole field in team colour, chips do nothing: two lines per team colour, 20 lines get hard to follow.

Separately, own page vs third mode: Rudy picked third mode (shares season/race selection, chips, safety car bands, markers and URL handling).

## Design (my calls unless marked above)

- **Mode switch**: the "Show as gap to" checkbox becomes a three-way segmented control: `Lap times · Gap to [driver] · Positions`. The reference select only shows in Gap mode. Default mode stays Gap.
- **URL**: new `mode=laps|gap|positions`; `gap=CODE` keeps the reference. Old links keep working: `gap=off` means laps, `gap=CODE` without `mode` means gap.
- **Axes**: y = position, P1 at the top, one tick per place, from P1 to the number of starters. Axis on the left. x starts at lap 0 = the starting grid (from `results.grid`, added to the race JSON as `Driver.grid`). Pit lane starts (`grid = 0`) start below the last grid slot, ordered behind everyone else.
- **Lines**: step-free straight segments between laps. Grey lines are drawn first, highlighted lines on top. Driver code labels at both ends for highlighted drivers (grid slot on the left, final place on the right); grey lines show their code only on hover.
- **Click a grey line** to highlight it (same as pressing its chip).
- **Markers**: safety car bands as now. Pit dots and retirement crosses for highlighted drivers only. A driver who retires on lap 1 (no lap rows) shows as a grid dot with a cross.
- **Tooltip** (crosshair on a lap): highlighted drivers with position on that lap and places gained or lost since the grid (`P4 (+3)`).
- **Selection**: switching into Positions keeps the current chips; if none, top 5 finishers. The y range never rescales to the selection (the whole field is always shown).
- Lapped cars: their position from the data is used as is; no special marking.

## Non-goals

- No seconds information in this mode (that is the gap view).
- No overtake detection or labelling of individual passes; the crossings speak for themselves.

## Left to the builder

- Exact styling of the segmented control, grey line opacity, label collision handling at the line ends.
- Pure helper in `src/lib` (e.g. `positionSeries(race)` returning lap 0..n per driver) with unit tests, an e2e check for the mode switch and URL.
- Note: 1988/89 Brazil have duplicated lap rows in the pipeline (known); positions there may look odd.
