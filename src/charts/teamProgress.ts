import * as d3 from 'd3';
import type { ProgressRow } from '../lib/progress';

const margin = { top: 12, right: 24, bottom: 36, left: 140 };
const ROW = 32;

/** "+312 ms", "−48 ms", "0 ms" */
export function formatGain(ms: number): string {
  const r = Math.round(ms);
  return r === 0 ? '0 ms' : `${r > 0 ? '+' : '−'}${Math.abs(r)} ms`;
}

/** `colors` maps constructorRef → colour (see assignTeamColors). */
export function renderTeamProgress(el: HTMLElement, rows: ProgressRow[], colors: Map<string, string>): void {
  el.replaceChildren();
  const width = Math.max(320, el.clientWidth);
  const innerW = width - margin.left - margin.right;
  const innerH = rows.length * ROW;
  const height = innerH + margin.top + margin.bottom;

  // Headroom so value labels beside the longest bars stay inside the chart.
  const extent = (d3.max(rows, (r) => Math.abs(r.gainMs ?? 0)) || 100) * (innerW < 400 ? 1.6 : 1.2);
  const x = d3.scaleLinear().domain([-extent, extent]).range([0, innerW]).nice();
  const y = d3.scaleBand<number>().domain(rows.map((r) => r.constructorId)).range([0, innerH]).padding(0.3);

  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${width} ${height}`).attr('width', width).attr('height', height)
    .attr('role', 'img').attr('aria-label', 'Race pace gained or lost per team, relative to the field');
  const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  g.append('g').attr('class', 'x-axis').attr('transform', `translate(0,${innerH})`)
    .call(d3.axisBottom(x).ticks(Math.max(2, Math.floor(innerW / 90))).tickFormat((v) => formatGain(+v)).tickSize(-innerH))
    .call((a) => a.select('.domain').remove());
  g.append('line').attr('class', 'zero').attr('x1', x(0)).attr('x2', x(0)).attr('y1', 0).attr('y2', innerH);

  const tooltip = d3.select(el).append('div').attr('class', 'tooltip').style('opacity', 0);

  for (const r of rows) {
    const cy = y(r.constructorId)!;
    const bh = y.bandwidth();
    g.append('text').attr('class', 'team-name').attr('x', -10).attr('y', cy + bh / 2 + 4).attr('text-anchor', 'end').text(r.team);
    if (r.gainMs == null) {
      g.append('text').attr('class', 'no-data').attr('x', x(0) + 6).attr('y', cy + bh / 2 + 4).text('no data');
      continue;
    }
    const x0 = Math.min(x(0), x(r.gainMs));
    const w = Math.max(1, Math.abs(x(r.gainMs) - x(0)));
    g.append('rect').attr('class', 'team-bar').attr('x', x0).attr('y', cy).attr('width', w).attr('height', bh)
      .attr('rx', 3).attr('fill', colors.get(r.constructorRef) ?? 'var(--muted)')
      .on('mousemove', (e) => {
        const [px, py] = d3.pointer(e, el);
        tooltip.html(`<b>${r.team}</b><br>${formatGain(r.gainMs!)} per 90 s lap vs the field`).style('opacity', 1)
          .style('left', `${Math.min(px + 12, width - 200)}px`).style('top', `${py + 12}px`);
      })
      .on('mouseleave', () => tooltip.style('opacity', 0));
    const right = r.gainMs >= 0;
    const lx = right ? x0 + w + 6 : x0 - 6;
    g.append('text').attr('class', 'bar-label').attr('x', lx).attr('y', cy + bh / 2 + 4)
      .attr('text-anchor', right ? 'start' : 'end').text(formatGain(r.gainMs));
  }
}
