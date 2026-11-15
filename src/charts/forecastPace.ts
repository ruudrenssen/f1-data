import * as d3 from 'd3';
import { formatSeconds } from '../lib/format';
import type { ForecastRound } from '../lib/types';

const margin = { top: 12, right: 72, bottom: 36, left: 140 };
const ROW = 32;

/** Team pace forecast: bar = form, marker = with circuit nudge, line = 80% range, dot = actual. `colors` maps constructorRef → colour. */
export function renderForecastPace(el: HTMLElement, round: ForecastRound, colors: Map<string, string>): void {
  el.replaceChildren();
  const rows = round.teams;
  const width = Math.max(320, el.clientWidth);
  const innerW = width - margin.left - margin.right;
  const innerH = rows.length * ROW;
  const height = innerH + margin.top + margin.bottom;

  const values = rows.flatMap((r) => [r.lowMs, r.highMs, r.formMs, r.actualMs ?? 0, 0]);
  const x = d3.scaleLinear().domain(d3.extent(values) as [number, number]).range([0, innerW]).nice();
  const y = d3.scaleBand<number>().domain(rows.map((r) => r.constructorId)).range([0, innerH]).padding(0.3);

  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${width} ${height}`).attr('width', width).attr('height', height)
    .attr('role', 'img').attr('aria-label', `Forecast race pace per team for the ${round.name}`);
  const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
  g.append('g').attr('class', 'x-axis').attr('transform', `translate(0,${innerH})`)
    .call(d3.axisBottom(x).ticks(Math.max(2, Math.floor(innerW / 90))).tickFormat((v) => formatSeconds(+v)).tickSize(-innerH))
    .call((a) => a.select('.domain').remove());
  g.append('line').attr('class', 'zero').attr('x1', x(0)).attr('x2', x(0)).attr('y1', 0).attr('y2', innerH);

  const tooltip = d3.select(el).append('div').attr('class', 'tooltip').style('opacity', 0);

  for (const r of rows) {
    const cy = y(r.constructorId)!;
    const bh = y.bandwidth();
    const mid = cy + bh / 2;
    const forecast = r.formMs + r.nudgeMs;
    const row = g.append('g').attr('class', 'fc-row')
      .on('mousemove', (e) => {
        const [px, py] = d3.pointer(e, el);
        const lines = [
          `<b>${r.team}</b>`,
          `Form: ${formatSeconds(r.formMs)}`,
          `Circuit nudge: ${formatSeconds(r.nudgeMs)}`,
          `Forecast: ${formatSeconds(forecast)} (80%: ${formatSeconds(r.lowMs)} to ${formatSeconds(r.highMs)})`,
        ];
        if (r.actualMs != null) lines.push(`Actual: ${formatSeconds(r.actualMs)}, off by ${formatSeconds(r.actualMs - forecast).replace(/^[+−]/, '')}`);
        tooltip.html(lines.join('<br>')).style('opacity', 1)
          .style('left', `${Math.min(px + 12, width - 240)}px`).style('top', `${py + 12}px`);
      })
      .on('mouseleave', () => tooltip.style('opacity', 0));
    row.append('rect').attr('class', 'fc-hit').attr('x', 0).attr('y', cy).attr('width', innerW).attr('height', bh).attr('fill', 'transparent');
    row.append('text').attr('class', 'team-name').attr('x', -10).attr('y', mid + 4).attr('text-anchor', 'end').text(r.team);
    row.append('rect').attr('class', 'fc-bar').attr('x', Math.min(x(0), x(r.formMs))).attr('y', cy)
      .attr('width', Math.max(1, Math.abs(x(r.formMs) - x(0)))).attr('height', bh).attr('rx', 3)
      .attr('fill', colors.get(r.constructorRef) ?? 'var(--muted)');
    row.append('line').attr('class', 'fc-range').attr('x1', x(r.lowMs)).attr('x2', x(r.highMs)).attr('y1', mid).attr('y2', mid);
    row.append('line').attr('class', 'fc-nudge').attr('x1', x(forecast)).attr('x2', x(forecast)).attr('y1', cy - 3).attr('y2', cy + bh + 3);
    if (r.actualMs != null) row.append('circle').attr('class', 'fc-actual').attr('cx', x(r.actualMs)).attr('cy', mid).attr('r', 5);
    row.append('text').attr('class', 'bar-label').attr('x', innerW + 8).attr('y', mid + 4).text(formatSeconds(forecast));
  }
}
