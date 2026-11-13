import * as d3 from 'd3';
import { linkTooltip } from './circuitNetwork';
import type { PeriodData } from '../lib/types';

const CELL = 22;
const LABEL = 110;

const color = d3.scaleDiverging<string>(d3.interpolateRgbBasis(['#d9622b', '#f2f2f2', '#14919b'])).domain([-0.6, 0, 0.6]).clamp(true);
/** Faded when few shared team-seasons. */
export const cellOpacity = (n: number) => Math.max(0.25, Math.min(1, n / 90));

/** Full square grid in cluster order: teal = alike, orange = opposite, faded = few shared seasons. */
export function renderCircuitGrid(el: HTMLElement, p: PeriodData, selected: number | null, onSelect: (index: number | null) => void): void {
  el.replaceChildren();
  const o = p.order;
  const size = LABEL + o.length * CELL + 10;
  const svg = d3.select(el).append('svg').attr('class', 'grid-svg').attr('width', size + 60).attr('height', size).attr('viewBox', `0 0 ${size + 60} ${size}`)
    .attr('role', 'img').attr('aria-label', 'Grid of how alike every pair of circuits is');
  const g = svg.append('g').attr('transform', `translate(${LABEL},${LABEL})`);
  const tooltip = d3.select(el).append('div').attr('class', 'tooltip').style('opacity', 0);
  const name = (i: number) => p.circuits[i].name;

  o.forEach((i, row) => o.forEach((j, col) => {
    const r = p.r[i][j];
    if (i === j || r === null) return;
    const sel = selected !== null && (i === selected || j === selected);
    g.append('rect').attr('class', `grid-cell${sel ? ' selected' : ''}`)
      .attr('data-a', p.circuits[i].ref).attr('data-b', p.circuits[j].ref)
      .attr('x', col * CELL).attr('y', row * CELL).attr('width', CELL - 1).attr('height', CELL - 1)
      .attr('fill', color(r)).attr('opacity', cellOpacity(p.n[i][j]))
      .on('mousemove', (e) => {
        const [px, py] = d3.pointer(e, el);
        tooltip.html(linkTooltip(name(i), name(j), r, p.n[i][j])).style('opacity', 1)
          .style('left', `${px + 12}px`).style('top', `${py + 12}px`);
      })
      .on('mouseleave', () => tooltip.style('opacity', 0))
      .on('click', () => onSelect(i === selected ? null : i));
  }));

  if (selected !== null) {
    const k = o.indexOf(selected);
    g.append('rect').attr('class', 'grid-focus').attr('x', 0).attr('y', k * CELL).attr('width', o.length * CELL).attr('height', CELL - 1);
    g.append('rect').attr('class', 'grid-focus').attr('x', k * CELL).attr('y', 0).attr('width', CELL - 1).attr('height', o.length * CELL);
  }

  o.forEach((i, k) => {
    const cls = `grid-label${i === selected ? ' selected' : ''}`;
    const click = () => onSelect(i === selected ? null : i);
    g.append('text').attr('class', cls).attr('data-ref', p.circuits[i].ref).attr('x', -6).attr('y', k * CELL + CELL / 2 + 4)
      .attr('text-anchor', 'end').text(name(i)).on('click', click);
    g.append('text').attr('class', cls).attr('data-ref', p.circuits[i].ref)
      .attr('transform', `translate(${k * CELL + CELL / 2 + 4},-6) rotate(-60)`).text(name(i)).on('click', click);
  });
}

/** Legend for the grid: colour ramp plus a note on fading. */
export function gridLegend(el: HTMLElement): void {
  el.replaceChildren();
  const w = 160;
  const svg = d3.select(el).append('svg').attr('width', w + 40).attr('height', 26).attr('class', 'grid-legend');
  const id = 'grid-ramp';
  const grad = svg.append('defs').append('linearGradient').attr('id', id);
  [-0.6, 0, 0.6].forEach((v, k) => grad.append('stop').attr('offset', `${k * 50}%`).attr('stop-color', color(v)));
  svg.append('text').attr('x', 0).attr('y', 17).text('opposite');
  svg.append('rect').attr('x', 58).attr('y', 6).attr('width', w - 60).attr('height', 12).attr('rx', 2).attr('fill', `url(#${id})`);
  svg.append('text').attr('x', w + 6).attr('y', 17).text('alike');
  el.append(' Faded = few shared seasons.');
}
