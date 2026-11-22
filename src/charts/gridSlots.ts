import * as d3 from 'd3';
import { slotPoints, slotSeries, type Measure, type SlotPoint } from '../lib/gridView';
import type { GridCircuit, GridPeriod } from '../lib/types';
import { pct } from './gridRanking';

const SERIES: { m: Measure; label: string; cls: string }[] = [
  { m: 'win', label: 'Win', cls: 'win' },
  { m: 'podium', label: 'Podium', cls: 'podium' },
];

/** "since 2000" / "all time": period label as a phrase. */
export const periodPhrase = (label: string) => (label === 'All time' ? 'all time' : label.toLowerCase());

/** Tooltip copy for one circuit slot point. */
export function slotDetail(circuit: string, period: string, p: SlotPoint, m: Measure): string {
  const unit = m === 'win' ? (p.k === 1 ? 'win' : 'wins') : p.k === 1 ? 'podium' : 'podiums';
  return `P${p.slot} at ${circuit} ${periodPhrase(period)}: ${p.k} ${unit} from ${p.n} starts (likely range ${Math.round(p.lo * 100)}–${pct(p.hi)})`;
}

/** Win and podium share per grid slot 1–10 for one circuit (solid, with 80% whiskers) against all circuits (dashed). */
export function drawGridSlots(el: HTMLElement, circuit: GridCircuit, period: GridPeriod): void {
  el.replaceChildren();
  const head = document.createElement('h2');
  head.className = 'panel-head';
  head.textContent = `${circuit.name} · ${circuit.races} races`;
  const chart = document.createElement('div');
  chart.className = 'chart slot-chart';
  el.append(head, chart);

  const width = Math.max(280, Math.min(560, chart.clientWidth || 480));
  const height = 280;
  const margin = { top: 12, right: 12, bottom: 34, left: 40 };
  const x = d3.scalePoint<number>().domain(d3.range(1, 11)).range([margin.left, width - margin.right]).padding(0.3);
  const y = d3.scaleLinear().domain([0, 1]).range([height - margin.bottom, margin.top]);
  const svg = d3.select(chart).append('svg').attr('viewBox', `0 0 ${width} ${height}`).attr('width', width).attr('height', height)
    .attr('role', 'img').attr('aria-label', `Win and podium share per grid slot at ${circuit.name}, ${periodPhrase(period.label)}`);
  svg.append('g').attr('class', 'x-axis').attr('transform', `translate(0,${height - margin.bottom})`).call(d3.axisBottom(x).tickFormat((d) => `P${d}`));
  svg.append('g').attr('transform', `translate(${margin.left},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(d3.format('.0%')).tickSize(-(width - margin.left - margin.right)))
    .call((g) => g.select('.domain').remove());
  const tooltip = d3.select(chart).append('div').attr('class', 'tooltip').style('opacity', 0);
  const line = d3.line<SlotPoint | null>().defined((p) => p !== null).x((p) => x(p!.slot)!).y((p) => y(p!.pct));

  for (const s of SERIES) {
    svg.append('path').datum(slotSeries(period.overall, s.m)).attr('class', `slot-line overall ${s.cls}`).attr('d', line);
    const pts = slotPoints(circuit.slots, s.m);
    svg.append('path').datum(slotSeries(circuit.slots, s.m)).attr('class', `slot-line ${s.cls}`).attr('d', line);
    const g = svg.append('g');
    for (const p of pts) {
      const cx = x(p.slot)!;
      g.append('line').attr('class', `slot-whisker ${s.cls}`).attr('x1', cx).attr('x2', cx).attr('y1', y(p.lo)).attr('y2', y(p.hi));
      const detail = slotDetail(circuit.name, period.label, p, s.m);
      g.append('circle').attr('class', `slot-point ${s.cls}`).attr('data-slot', p.slot).attr('data-series', s.m)
        .attr('cx', cx).attr('cy', y(p.pct)).attr('r', 4).attr('tabindex', 0).attr('aria-label', detail)
        .on('mouseenter focus', (e: Event) => {
          const [px, py] = e instanceof MouseEvent ? d3.pointer(e, chart) : [cx, y(p.pct)];
          tooltip.text(detail).style('opacity', 1).style('left', `${Math.min(px + 12, width - 200)}px`).style('top', `${py + 12}px`);
        })
        .on('mouseleave blur', () => tooltip.style('opacity', 0));
    }
  }

  const legend = document.createElement('p');
  legend.className = 'slot-legend muted';
  legend.innerHTML = '<span class="key win"></span>Win <span class="key podium"></span>Podium · solid: this circuit, dashed: all circuits · bars: likely range';
  const furthest = document.createElement('p');
  furthest.className = 'slot-furthest';
  const w = circuit.furthestWinner;
  if (w) furthest.textContent = `Furthest back to win: P${w.slot}, ${w.driver}, ${w.year} ${w.race}`;
  el.append(legend);
  if (w) el.append(furthest);
}
