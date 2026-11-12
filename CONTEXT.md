# F1 data visualisations

Data visualisations about F1

## Tech stack
- use (D3)[https://d3js.org/getting-started] for data visualisations.
- use (Astro)[https://docs.astro.build] for rendering the pages and components

## Data
The source data is stored as csv in `./csv`

## Visualisations

### Laptimes per race and driver
Shows the laptimes for each driver per race. Pick a season, a race and select the drivers for who you want to see the lap times. The laptimes will show as a line chart.

#### Axis
- x-axis: lapnumber
- y-axis: laptime

#### Markers
- show a marker for every pit stop the driver makes. Show the time of the pit stop next to the marker
- show a marker if a driver retires early from the race. Show the reason the driver retired next to the marker

### Progression per team between two points in time
Show the relative performance gain or loss compared to other teams between two races. Select a season and two races. The graph will show how much performance is lost or gained per team relative to the field.

#### Axis
- x-axis: performance gained or lost in ms
- y-axis: the teams