# Home page redesign: design

Date: 2026-11-22 · Size: project · Status: awaiting Rudy's approval
Mockup (approved look): https://claude.ai/artifact/Lsf2oPTxJ3hdHa1JY3sAQb

## Intent
The home page is a **portfolio piece** Rudy shows to other people. It has to prove craft in the first screen and then show the range of what the site does. Today it is one small heading and nine text cards.

## Goals
- Very large headings in the site's own Formula1 font (Titillium Web stays the body font).
- A full-screen hero with a large chart from real data that draws itself on load. It **alternates between several races on each page load**.
- One full section ("chapter") per page, nine in total, each with a huge heading or number, a large chart teaser drawn from real data, a short line of copy and an animated button into that page.
- Scroll animations: content rises in, charts draw or grow as they enter the viewport.
- Parallax: hero chart and title drift away on scroll; each chapter's huge outlined number (01 to 09) moves slower than the page.
- Animated CTAs: red pill buttons with a white wipe and sliding arrow on hover; the hero and footer buttons pulse.
- The site nav (Base layout) keeps listing all nine pages; no "More" item.

## Non-goals
- No photos or licensed imagery; every visual is drawn from the CSV data.
- No live D3 charts on the home page and no fetching of race JSON in the browser.
- No changes to the other pages.
- No public deployment (the Formula1 font is proprietary; the repo stays private).

## Anti-goals
- Motion that makes anything unreadable or hidden when animations don't run.
- Invented or hard-coded numbers that drift from the data.
- A slow page: the home page should stay light (no large client JS bundle).

## Approaches
1. **Real data, drawn at build time (picked by Rudy).** Astro computes the teaser charts from the CSV pipeline and renders them as inline SVG. Real data, fast, crisp at any size, follows the theme, works without motion.
2. Live mini charts in the browser: most interactive, but heavier, slower on phones and duplicating the real pages.
3. Screenshots of the real pages in device frames: quickest, but bitmaps, one theme only, and they go stale.

## Page structure (as in the mockup)
| # | Section | Visual | Heading |
|---|---------|--------|---------|
| – | Hero | Position of every car, every lap, of one race picked at random from a list; two cars highlighted in team colour, the rest faint | "Seventy-seven seasons." + a red closing line per race |
| 01 | Lap times | Gap to the leader per lap for the **winner and the runner-up** (two lines, behind plotted downward, as in the site's gap view), Abu Dhabi 2021 | "25 seconds behind. Then the win." |
| 02 | Team progression | Diverging bars: race pace gained/lost per team between the first and the latest race of the current season, ms on a 90 s lap, biggest loss on top | "{Biggest gainer} found {x} s." |
| 03 | Pit stops | Huge number: fastest stationary stop in the data (OpenF1, from Austin 2024 on; the copy says "since 2024", not "ever"); bars: median stop per team in the latest complete season | "{1.8} s" |
| 04 | Circuit similarity | Small network: the strongest circuit families from the circuits data | "Fast at Monza? Expect Baku." |
| 05 | Championship | Points per round for the top two of the 2021 drivers' title | "395.5 to 387.5" |
| 06 | Qualifying | Bars: median gap to the weekend's fastest lap, top 8 drivers of the current season | "{0.106} s" |
| 07 | Grid slot | Bars on a red band: pole win % for the top 4 and bottom circuit, period 2000 on, min 8 races | "Pole wins {71}% at {Singapore}. At {Silverstone}, {32}%." |
| 08 | Race forecast | Range bars + dot per team for the next GP; favourite's win chance in the copy | "{Las Vegas}: …" |
| 09 | GOATS | Huge number: most wins; bars: top 8 winners in team colour | "{106}" |
| – | Footer | – | "Pick a race." + pulsing CTA to lap times |

Values in `{braces}` come from the data at build time, so they update after `npm run fetch:kaggle`. Sections 01, 04 and 05 tell a fixed story (Abu Dhabi 2021, Monza/Baku, 2021 title); their visuals still come from the data, only the headline copy is written by hand.

Hero races: Abu Dhabi 2021 (VER, HAM · "one last lap."), Brazil 2008 (MAS, HAM · "one last corner."), Hungary 2021 (OCO, HAM · "one wild Sunday."), Canada 2011 (BUT, VET · "last to first."). The hero's CTA links to that race on the lap-times page.

Each CTA deep-links to the matching view where the page supports it (for example the lap-times page in gap mode for Abu Dhabi 2021, the championship page for 2021, the forecast page for the next GP).

Layout alternates dark and light bands (01 dark, 02 light, 03 dark, …, grid slot on the accent red). Phone: every chapter stacks to one column, no horizontal scroll.

## How it is built (decided)
- Teaser data is computed at build time by a new pure module (e.g. `src/lib/home.ts`) from the same loaded CSVs and existing lib functions (pace, pit stops, grid slot, qualifying, forecast, GOATS), then rendered as inline SVG/HTML in `src/pages/index.astro`. Unit-tested like the other lib modules.
- Scroll effects use CSS scroll-driven animations (`animation-timeline: view()` / `scroll()`) inside `@supports` and `@media (prefers-reduced-motion: no-preference)`. Without support, or with reduced motion, everything is shown in its final state. No scroll-listener JS.
- Hero alternation: all hero races are rendered server-side; a tiny inline script shows one at random on load. Without JS the first one shows.
- Formula1 for headings, chapter numbers and CTAs via the existing font provider; Titillium Web body.
- Team colours from `teamColors.ts`.

## Builder's calls (Claude's, check while reading)
- **No current season or next GP** (e.g. after Abu Dhabi, or early in a season before two races have pace data): team progression and qualifying use the latest season with at least two races of data; the forecast uses the next unraced round, else the last round of the latest forecast season, with the copy saying "Last forecast" instead of naming tonight. `home.ts` tests cover both cases.
- Pit-stop copy names the data's range ("since 2024") so the number is not read as an all-time record.

## Light and dark
The home page is an **always-dark showcase** (Rudy, 2026-11-22): it keeps the approved mockup look in light and dark mode, light and red bands included, and sets its own colour tokens instead of the site's theme tokens. Other pages keep following the system setting; the shared site header stays as it is.

## Left to the builder
- Exact file split (components per chapter or one page), SVG sizes and paths, animation timings.
- Updating `tests/e2e/home.spec.ts` (nine sections, each CTA resolves, content visible with reduced motion) and adding unit tests for `home.ts`.
- Known pre-existing failing e2e on main: `circuits.spec.ts:64`; not in scope.
