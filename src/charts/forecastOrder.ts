import * as d3 from 'd3';
import type { ForecastRound } from '../lib/types';

const ROW = 24;
const margin = { top: 28, right: 16, bottom: 8, left: 16 };
const COL = 150;

/** Forecast finishing order, and for past GPs the actual order with a line per driver. */
export function renderForecastOrder(el: HTMLElement, round: ForecastRound, colors: Map<string, string>): void {
  el.replaceChildren();
  const drivers = round.drivers;
  const withActual = round.done ? drivers.filter((d) => d.actual != null).sort((a, b) => a.actual! - b.actual!) : [];
  const actualRank = new Map(withActual.map((d, i) => [d.driverId, i]));
  const width = Math.max(320, Math.min(el.clientWidth, 640));
  const innerW = width - margin.left - margin.right;
  const innerH = drivers.length * ROW;
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${width} ${innerH + margin.top + margin.bottom}`)
    .attr('width', width).attr('height', innerH + margin.top + margin.bottom)
    .attr('role', 'img').attr('aria-label', `Forecast finishing order for the ${round.name}`);
  const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
  const colW = Math.min(COL, innerW / 3);
  const yAt = (i: number) => i * ROW + ROW / 2;
  const color = (ref: string) => colors.get(ref) ?? 'var(--muted)';

  g.append('text').attr('class', 'axis-title').attr('x', 0).attr('y', -10).text('Forecast');
  if (round.done) g.append('text').attr('class', 'axis-title').attr('x', innerW).attr('y', -10).attr('text-anchor', 'end').text('Result');

  for (const [i, d] of drivers.entries()) {
    const slot = g.append('g').attr('class', 'fc-slot').attr('transform', `translate(0,${yAt(i)})`);
    slot.append('text').attr('class', 'fc-pos').attr('x', 0).attr('y', 4).text(String(d.predicted));
    slot.append('rect').attr('x', 22).attr('y', -6).attr('width', 4).attr('height', 12).attr('fill', color(d.constructorRef));
    slot.append('text').attr('class', 'fc-code').attr('x', 32).attr('y', 4).text(d.code).append('title').text(d.name);
    const j = actualRank.get(d.driverId);
    if (j == null) continue;
    g.append('line').attr('class', 'fc-link').attr('x1', colW).attr('x2', innerW - colW).attr('y1', yAt(i)).attr('y2', yAt(j))
      .attr('stroke', color(d.constructorRef)).attr('stroke-dasharray', d.dashed ? '6 4' : null);
  }
  for (const [j, d] of withActual.entries()) {
    const slot = g.append('g').attr('class', 'fc-actual-slot').attr('transform', `translate(${innerW},${yAt(j)})`);
    slot.append('text').attr('class', 'fc-code').attr('x', -32).attr('y', 4).attr('text-anchor', 'end').text(d.code).append('title').text(d.name);
    slot.append('rect').attr('x', -26).attr('y', -6).attr('width', 4).attr('height', 12).attr('fill', color(d.constructorRef));
    slot.append('text').attr('class', 'fc-pos').attr('x', 0).attr('y', 4).attr('text-anchor', 'end').text(d.retired ? 'DNF' : String(d.actual));
  }
}
