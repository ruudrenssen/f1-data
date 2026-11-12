import * as d3 from 'd3';
import type { PitRow } from '../lib/pitStops';

const ROTATE_BELOW = 84; // px per column; narrower columns get slanted team names

/** "22.4 s" */
export function formatSeconds(ms: number, digits = 1): string {
  return `${(ms / 1000).toFixed(digits)} s`;
}

/** Columns sorted as given (fastest first). `colors` maps constructorRef → colour (see assignTeamColors). */
export function renderPitStops(el: HTMLElement, rows: PitRow[], colors: Map<string, string>, scope: 'race' | 'season'): void {
  el.replaceChildren();
  if (rows.length === 0) {
    el.innerHTML = '<p class="muted">No pit stop times for this selection.</p>';
    return;
  }
  const width = Math.max(320, el.clientWidth);
  const slanted = (width - 60) / rows.length < ROTATE_BELOW;
  const margin = { top: 24, right: 12, bottom: slanted ? 96 : 40, left: 48 };
  const height = 360 + margin.bottom;
  const innerW = width - margin.left - margin.right;
  const innerH = height - margin.top - margin.bottom;

  const x = d3.scaleBand<number>().domain(rows.map((r) => r.constructorId)).range([0, innerW]).padding(0.25);
  const y = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.ms)! * 1.08]).range([innerH, 0]).nice();
  const tickDigits = y.domain()[1] <= 5000 ? 1 : 0;

  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${width} ${height}`).attr('width', width).attr('height', height)
    .attr('role', 'img').attr('aria-label', 'Stationary pit stop time per team, fastest on the left');
  const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  g.append('g').attr('class', 'y-axis')
    .call(d3.axisLeft(y).ticks(5).tickFormat((v) => `${(+v / 1000).toFixed(tickDigits)} s`).tickSize(-innerW))
    .call((a) => a.select('.domain').remove());

  const xAxis = g.append('g').attr('class', 'x-axis').attr('transform', `translate(0,${innerH})`)
    .call(d3.axisBottom(x).tickSize(0).tickPadding(8).tickFormat((id) => rows.find((r) => r.constructorId === id)!.team));
  xAxis.selectAll<SVGTextElement, number>('text').attr('class', 'team-name');
  if (slanted) xAxis.selectAll('text').attr('text-anchor', 'end').attr('transform', 'rotate(-40)').attr('dx', '-0.4em').attr('dy', '0.4em');

  const tooltip = d3.select(el).append('div').attr('class', 'tooltip').style('opacity', 0);
  const what = scope === 'season' ? 'normalised season median' : 'median';

  for (const r of rows) {
    const cx = x(r.constructorId)!;
    const bw = x.bandwidth();
    g.append('rect').attr('class', 'pit-column').attr('x', cx).attr('y', y(r.ms)).attr('width', bw).attr('height', innerH - y(r.ms))
      .attr('rx', 3).attr('fill', colors.get(r.constructorRef) ?? 'var(--muted)')
      .on('mousemove', (e) => {
        const [px, py] = d3.pointer(e, el);
        tooltip.html(`<b>${r.team}</b><br>${formatSeconds(r.ms, 2)} ${what}<br>${r.stops} clean stop${r.stops === 1 ? '' : 's'}`).style('opacity', 1)
          .style('left', `${Math.min(px + 12, width - 200)}px`).style('top', `${py + 12}px`);
      })
      .on('mouseleave', () => tooltip.style('opacity', 0));
    // Narrow columns: drop the unit (the axis has it) and shrink the label so neighbours don't overlap.
    const narrow = bw < 40;
    g.append('text').attr('class', 'bar-label').attr('x', cx + bw / 2).attr('y', y(r.ms) - 6).attr('text-anchor', 'middle')
      .style('font-size', narrow ? '9px' : '').text(narrow ? (r.ms / 1000).toFixed(1) : formatSeconds(r.ms));
  }
}
