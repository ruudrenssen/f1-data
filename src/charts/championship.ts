import * as d3 from 'd3';
import type { ChampDecided, ChampEntry, ChampionshipFile } from '../lib/types';

const margin = { top: 24, right: 120, bottom: 88, left: 56 };
/** Minimum vertical distance between end labels, in px. */
const LABEL_GAP = 12;

/** "Monaco Grand Prix" → "Monaco"; "Grand Prix" elsewhere in the name → "GP"; names without it unchanged. */
export function shortRaceName(name: string): string {
  return name.replace(/\s*Grand Prix$/, '').replace(/Grand Prix/g, 'GP') || name;
}

/** Highest points among the given entries (0 when none). Drives the y domain. */
export function maxPoints(entries: ChampEntry[]): number {
  return d3.max(entries.flatMap((e) => e.points), (v) => v ?? 0) ?? 0;
}

/** Label y positions pushed apart to at least `gap`, keeping their order and staying at or above `max`; input need not be sorted. */
export function spreadLabels(ys: number[], gap: number, max = Infinity): number[] {
  const order = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y || a.i - b.i);
  const out = [...ys];
  let prev = -Infinity;
  for (const o of order) { prev = Math.max(o.y, prev + gap); out[o.i] = prev; }
  // Labels pushed past the bottom edge move back up, pushing their neighbours up in turn.
  let next = max + gap;
  for (const o of [...order].reverse()) { next = Math.min(out[o.i], next - gap); out[o.i] = next; }
  return out;
}

const fmtPoints = (v: number) => String(Math.round(v * 10) / 10);

/** "VER 43 · P2": label, points and position at round index `i`. */
export function endLabel(e: ChampEntry, i: number): string {
  const p = e.points[i], pos = e.positions[i];
  return [e.label, p != null ? fmtPoints(p) : null].filter(Boolean).join(' ') + (pos != null ? ` · P${pos}` : '');
}

export type ChampChartOptions = {
  /** Last round index drawn (the slider's position). */
  upTo: number;
  decided: ChampDecided | null;
  /** Label of the champion's entry, for the marker; shown even when that entry is hidden. */
  championLabel: string | null;
};

/** Running points per entry up to `opts.upTo`, in a frame fixed to the full calendar and the given entries' season-end totals. */
export function renderChampionship(el: HTMLElement, file: ChampionshipFile, entries: ChampEntry[], colors: Map<string, string>, opts: ChampChartOptions): void {
  // Measure before clearing: reading layout while the chart is empty shrinks the page, and Safari then
  // clamps the scroll position, so every slider or play step jumped back up.
  const width = Math.max(320, el.clientWidth);
  el.replaceChildren();
  const height = Math.min(600, Math.max(360, width * 0.55));
  const innerW = width - margin.left - margin.right;
  const innerH = height - margin.top - margin.bottom;
  const rounds = file.rounds;

  const x = d3.scalePoint<number>().domain(rounds.map((_, i) => i)).range([0, innerW]).padding(0.3);
  const y = d3.scaleLinear().domain([0, Math.max(1, maxPoints(entries))]).range([innerH, 0]).nice();

  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${width} ${height}`).attr('width', width).attr('height', height)
    .attr('role', 'img').attr('aria-label', `Championship points, ${file.year}`);
  const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  g.append('g').attr('class', 'x-axis').attr('transform', `translate(0,${innerH})`)
    .call(d3.axisBottom(x).tickFormat((i) => shortRaceName(rounds[i].name)).tickSizeOuter(0))
    .call((a) => a.selectAll('text').attr('text-anchor', 'end').attr('transform', 'rotate(-45)').attr('dx', '-0.5em').attr('dy', '0.3em'))
    .call((a) => a.selectAll<SVGGElement, number>('.tick').classed('not-run', (i) => !rounds[i].done));
  g.append('g').attr('class', 'y-axis')
    .call(d3.axisLeft(y).ticks(6).tickFormat((v) => fmtPoints(+v)).tickSize(-innerW))
    .call((a) => a.select('.domain').remove());
  g.append('text').attr('class', 'axis-title').attr('x', 0).attr('y', -10).text('Points');

  type P = { i: number; v: number };
  const pts = (e: ChampEntry): P[] => e.points.flatMap((v, i) => (v == null || i > opts.upTo ? [] : [{ i, v }]));
  const line = d3.line<P>().x((p) => x(p.i)!).y((p) => y(p.v));
  const layer = g.append('g');
  for (const e of entries) {
    layer.append('path').attr('class', 'champ-line').datum(pts(e)).attr('d', line)
      .attr('fill', 'none').attr('stroke', colors.get(e.constructorRef)!).attr('stroke-width', 2)
      .attr('stroke-dasharray', e.dashed ? '6 4' : null);
  }

  // "Title decided" marker once the slider has reached that round.
  const d = opts.decided;
  if (d && d.round <= opts.upTo && opts.championLabel) {
    g.append('line').attr('class', 'decided-mark').attr('x1', x(d.round)!).attr('x2', x(d.round)!).attr('y1', 0).attr('y2', innerH);
    g.append('text').attr('class', 'decided-label').attr('x', x(d.round)! - 6).attr('y', 12).attr('text-anchor', 'end')
      .text(`${opts.championLabel} champion`);
  }

  // End labels at each line's last point, pushed apart so equal totals stay readable.
  const ends = entries.map((e) => pts(e).at(-1)).map((p) => (p ? { x: x(p.i)!, y: y(p.v) } : null));
  const spread = spreadLabels(ends.map((p) => p?.y ?? 0), LABEL_GAP, innerH);
  entries.forEach((e, k) => {
    if (!ends[k]) return;
    layer.append('text').attr('class', 'champ-label').attr('x', ends[k]!.x + 6).attr('y', spread[k] + 4)
      .attr('fill', colors.get(e.constructorRef)!).text(endLabel(e, pts(e).at(-1)!.i));
  });

  // Crosshair + tooltip on the nearest run round; the overlay sits on top so grid lines don't block it.
  const tooltip = d3.select(el).append('div').attr('class', 'tooltip').style('opacity', 0);
  const rule = g.append('line').attr('class', 'crosshair').attr('y1', 0).attr('y2', innerH).style('opacity', 0);
  const done = rounds.map((r, i) => (r.done && i <= opts.upTo ? i : -1)).filter((i) => i >= 0);
  g.append('rect').attr('class', 'overlay').attr('width', innerW).attr('height', innerH).attr('fill', 'transparent')
    .on('mousemove', (ev) => {
      if (!done.length) return;
      const px = d3.pointer(ev)[0];
      const i = done.reduce((a, b) => (Math.abs(x(b)! - px) < Math.abs(x(a)! - px) ? b : a));
      rule.attr('x1', x(i)!).attr('x2', x(i)!).style('opacity', 1);
      const rows = entries.filter((e) => e.points[i] != null).sort((a, b) => b.points[i]! - a.points[i]! || (a.positions[i] ?? Infinity) - (b.positions[i] ?? Infinity))
        .map((e) => `<tr><td>${e.label}</td><td>${fmtPoints(e.points[i]!)}</td><td>${e.positions[i] != null ? `P${e.positions[i]}` : ''}</td></tr>`).join('');
      const [tx, ty] = d3.pointer(ev, el);
      tooltip.html(`<b>Round ${rounds[i].round} · ${rounds[i].name}</b><table>${rows}</table>`).style('opacity', 1)
        .style('left', `${Math.min(tx + 12, width - 200)}px`).style('top', `${ty + 12}px`);
    })
    .on('mouseleave', () => { rule.style('opacity', 0); tooltip.style('opacity', 0); });
}
