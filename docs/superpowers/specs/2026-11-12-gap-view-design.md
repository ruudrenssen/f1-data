# Lap chart: "Show as gap to" view

Short design for a small change to the lap times page.

## Intent

Raw lap times are good for reading pace and tyre wear. They don't show how the race unfolded: who was where, when, and how gaps opened and closed. A cumulative gap view does. It becomes the default view of the lap times page.

## Goals

- A **"Show as gap to"** checkbox on the lap times page, with a **driver select** beside it. Checked by default.
- In gap mode, each selected driver's line shows their **cumulative race time minus the reference driver's** at the end of each lap. The reference driver is a flat line at 0.
- The **race winner** is the default reference.
- The reference driver's chip is **highlighted and locked on**, so it can't be unchecked.
- Unchecking the box brings back the current lap-time chart, unchanged.

## Non-goals

- No changes to the data pipeline or the JSON files. Gaps are computed in the browser from `race.laps`.
- No gap view on the other pages.

## Anti-goals

- The two views must not be confused with each other. A reader should never mistake a gap axis for a lap-time axis.

## Decisions (Rudy's)

- Gap view is **on by default**.
- **Behind plots downward**: the reference line is at the top and drivers who are behind fall away below it.
- The **y-axis is on the right** in gap mode and on the left for lap times, so that flipping the direction isn't confusing.
- Approach: one chart with two modes (below).

## Approaches

1. **One chart, two modes (picked).** `renderLapTimes` gets a mode option. The gap maths lives in a small pure function in `src/lib/` with unit tests. Safety car bands, pit markers, retirement markers, the tooltip and the chips are shared, so the two views stay consistent.
2. **A separate gap chart.** A second chart file is simpler to read on its own, but about 80% of the code would be duplicated and the two charts would drift apart. Rejected.

## Design

**Gap maths.** `cumulativeGaps(race, refId)` returns `{ lap, gapMs, position }[]` per driver. `gapMs` at lap *n* is the driver's summed lap times for laps 1 to *n* minus the reference's sum over the same laps. Laps are matched by lap number, as in any race-history chart, so a lapped driver keeps growing past one lap behind. Each line covers only the laps that both the driver and the reference completed. If the reference retires, every line stops on the reference's last lap.

**Chart in gap mode.**
- Y domain runs from the most negative gap (a driver ahead of a non-winner reference, plotted above 0) to the largest gap among the selected drivers, with `.nice()`. There is no 110% cap.
- Axis title "Gap to VER". Ticks are formatted as `+12s`, or `+1:05` above a minute, and `−3s` for drivers ahead.
- The axis sits on the right. Driver end labels move inside the plot, just past each line's last point, and the right margin grows to fit both.
- The reference line is drawn thicker than the others.
- Safety car bands, pit and retirement markers are positioned on the gap values. The ▲ over-cap markers don't apply in this mode.
- The tooltip shows each driver's gap and position on that lap.

**Controls.**
- The checkbox and select go in the existing `.controls` row after Race. The select lists drivers with laps, in finishing order, and is disabled while the box is unchecked.
- Choosing a reference adds it to the selection if needed. The previous reference stays selected but can be unchecked again.
- The locked chip keeps `aria-pressed="true"`, gets `aria-disabled="true"` and a stronger outline, and ignores clicks. Its title reads "Reference driver".

**Defaults and URL.**
- With no drivers in the URL, gap mode starts with the **top 5 finishers** that have laps. Lap-time mode keeps the current default of two.
- URL: `gap=VER` sets the reference and `gap=off` gives lap-time mode. No `gap` param means gap mode with the winner as reference, so old links open in gap mode.
- When switching races: if the reference has laps in the new race, keep them, otherwise fall back to that race's winner. Selected drivers carry over as they do today.

## Left to the builder (my calls; Rudy can override)

- Top 5 as the gap-mode default.
- Keeping the chosen reference when switching races instead of resetting to the winner.
- A thicker reference line as the "highlight" on the chart, in addition to the chip.
- Exact tick formatting and margin sizes.
- Tests: unit tests for `cumulativeGaps` (reference retires, lapped driver, driver ahead) and for URL parsing of `gap`; extend the lap-times e2e test to cover toggling the box and the locked chip.
