import * as d3 from 'd3';
import type { QualiEntry } from '../lib/types';

export type QualiMetric = 'gap' | 'gained';

const ROW = 26;
const margin = { top: 6, right: 56, bottom: 6, left: 110 };

/** 5 → "+5.0", −1.84 → "−1.8"; rounds to 0.1, so tiny values read "0.0". */
export function formatAvg(v: number): string {
  const r = Math.round(v * 10) / 10;
  return r === 0 ? '0.0' : `${r > 0 ? '+' : '−'}${Math.abs(r).toFixed(1)}`;
}

/** Gap: the file's order (best first, faded last). Gained: lowest (biggest loss) first, faded last. Entries without a value are left out. */
export function seasonOrder(entries: QualiEntry[], metric: QualiMetric): QualiEntry[] {
  if (metric === 'gap') return entries.filter((e) => e.gapMs != null);
  return entries.filter((e) => e.gainedAvg != null)
    .sort((a, b) => Number(a.faded) - Number(b.faded) || a.gainedAvg! - b.gainedAvg!);
}

/** `colors` maps constructorRef → colour (see assignTeamColors). */
export function renderQualiSeason(el: HTMLElement, entries: QualiEntry[], metric: QualiMetric, colors: Map<string, string>): void {
  el.replaceChildren();
  const rows = seasonOrder(entries, metric);
  if (!rows.length) { el.innerHTML = '<p class="muted">No data for this season.</p>'; return; }
  const width = Math.max(320, el.clientWidth);
  const left = Math.min(margin.left, Math.max(48, d3.max(rows, (e) => e.label.length * 7 + 12)!));
  const innerW = width - left - margin.right;
  const height = rows.length * ROW + margin.top + margin.bottom;
  const value = (e: QualiEntry) => (metric === 'gap' ? e.gapMs! : e.gainedAvg!);
  const ext = d3.max(rows, (e) => Math.abs(value(e))) || 1;
  const x = metric === 'gap'
    ? d3.scaleLinear().domain([0, ext]).range([0, innerW])
    : d3.scaleLinear().domain([-ext, ext]).range([0, innerW]);

  const label = metric === 'gap' ? 'Median gap to the fastest lap per driver or team, ms on a 90 s lap' : 'Average places gained from qualifying to the finish';
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${width} ${height}`).attr('width', width).attr('height', height)
    .attr('role', 'img').attr('aria-label', label);
  const g = svg.append('g').attr('transform', `translate(${left},${margin.top})`);
  if (metric === 'gained') g.append('line').attr('class', 'zero').attr('x1', x(0)).attr('x2', x(0)).attr('y1', 0).attr('y2', rows.length * ROW);
  const tooltip = d3.select(el).append('div').attr('class', 'tooltip').style('opacity', 0);

  rows.forEach((e, i) => {
    const y0 = i * ROW;
    const mid = y0 + ROW / 2 + 4;
    const v = value(e);
    const row = g.append('g').attr('class', `qs-row${e.faded ? ' faded' : ''}`);
    row.append('rect').attr('class', 'qr-hit').attr('x', -left).attr('y', y0).attr('width', width).attr('height', ROW).attr('fill', 'transparent');
    row.append('text').attr('class', 'qs-label').attr('x', -8).attr('y', mid).attr('text-anchor', 'end').text(e.label);
    const x0 = Math.min(x(0), x(v));
    const w = Math.max(2, Math.abs(x(v) - x(0)));
    row.append('rect').attr('class', 'qs-bar').attr('x', x0).attr('y', y0 + 5).attr('width', w).attr('height', ROW - 10).attr('rx', 3)
      .attr('fill', colors.get(e.constructorRef) ?? 'var(--muted)');
    const right = v >= 0;
    row.append('text').attr('class', 'bar-label qs-value').attr('x', right ? x0 + w + 6 : x0 - 6).attr('y', mid)
      .attr('text-anchor', right ? 'start' : 'end').text(metric === 'gap' ? String(Math.round(v)) : formatAvg(v));
    row.on('mousemove', (ev) => {
      const [px, py] = d3.pointer(ev, el);
      const body = metric === 'gap'
        ? `${e.races} races · best ${Math.round(e.bestGapMs!)} ms, worst ${Math.round(e.worstGapMs!)} ms`
        : `${e.finishes} finishes · ${e.gainedTotal > 0 ? '+' : e.gainedTotal < 0 ? '−' : ''}${Math.abs(e.gainedTotal)} places in total`;
      tooltip.html(`<b>${e.label}</b><br>${body}`).style('opacity', 1)
        .style('left', `${Math.min(px + 12, width - 200)}px`).style('top', `${py + 12}px`);
    }).on('mouseleave', () => tooltip.style('opacity', 0));
  });
}
