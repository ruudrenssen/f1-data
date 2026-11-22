import * as d3 from 'd3';
import { lapTime } from '../lib/format';
import { quantile } from '../lib/stats';
import type { QualiRace, QualiRow } from '../lib/types';

const ROW = 28;
const CUT = 18;
const margin = { top: 6, right: 52, bottom: 6, left: 74 };
/** Space after the bar for the "+1.114" label. */
const LABEL_W = 52;

/**
 * ▲3 / ▼1 / 0. A finisher without a qualifying position shows their finish (P5); a non-finisher DNF;
 * a driver without a result in a race that was run DNS; — while the race has no result at all.
 */
export function formatGained(r: Pick<QualiRow, 'gained' | 'finish' | 'status'>, raceHasResult: boolean): string {
  if (!raceHasResult) return '—';
  if (r.gained != null) return r.gained > 0 ? `▲${r.gained}` : r.gained < 0 ? `▼${-r.gained}` : '0';
  if (r.finish != null) return `P${r.finish}`;
  return r.status === null ? 'DNS' : 'DNF';
}

/** 201 → "+0.201" */
export function formatGap(ms: number): string {
  return `+${(ms / 1000).toFixed(3)}`;
}

/** Axis end: twice the 75th-percentile gap, at least 1.5 s, so one wet-session lap doesn't squash the field. */
export function gapCap(rows: Pick<QualiRow, 'gapMs'>[]): number {
  const q = quantile(rows.map((r) => r.gapMs).filter((g): g is number => g != null), 0.75) ?? 0;
  return Math.max(1500, 2 * q);
}

const sessionName = (s: number) => `Q${s}`;

/** `colors` maps constructorRef → colour (see assignTeamColors). */
export function renderQualiRace(el: HTMLElement, race: QualiRace, colors: Map<string, string>): void {
  el.replaceChildren();
  const width = Math.max(320, el.clientWidth);
  const innerW = width - margin.left - margin.right;
  const cutAfter = new Set(race.cuts);
  // Rows' y positions, with room for a divider after each cut.
  const ys: number[] = [];
  let yPos = 0;
  race.rows.forEach((r, i) => {
    ys.push(yPos);
    yPos += ROW;
    if (r.position != null && cutAfter.has(r.position) && i < race.rows.length - 1) yPos += CUT;
  });
  const height = yPos + margin.top + margin.bottom;
  const cap = gapCap(race.rows);
  const x = d3.scaleLinear().domain([0, cap]).range([0, Math.max(40, innerW - LABEL_W)]);

  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${width} ${height}`).attr('width', width).attr('height', height)
    .attr('role', 'img').attr('aria-label', `Qualifying order and gap to the fastest lap, ${race.name}`);
  const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
  const tooltip = d3.select(el).append('div').attr('class', 'tooltip').style('opacity', 0);
  const fastest = race.rows.find((r) => r.gapMs === 0);
  const anyTimes = race.rows.some((r) => r.bestMs != null);
  const hasResult = race.rows.some((r) => r.status != null);

  race.rows.forEach((r, i) => {
    const y0 = ys[i];
    const mid = y0 + ROW / 2 + 4;
    const row = g.append('g').attr('class', 'qr-row');
    row.append('rect').attr('class', 'qr-hit').attr('x', -margin.left).attr('y', y0).attr('width', width).attr('height', ROW).attr('fill', 'transparent');
    row.append('text').attr('class', 'qr-pos').attr('x', -48).attr('y', mid).attr('text-anchor', 'end').text(r.position ?? '');
    row.append('text').attr('class', 'qr-code').attr('x', -40).attr('y', mid).text(r.code);
    if (r.gapMs == null) {
      row.append('text').attr('class', 'no-data').attr('x', 0).attr('y', mid).text(anyTimes ? 'no time' : '');
    } else if (r === fastest) {
      row.append('text').attr('class', 'bar-label qr-fastest').attr('x', 0).attr('y', mid).text(lapTime(r.bestMs!));
    } else {
      const over = r.gapMs > cap;
      const w = Math.max(2, x(Math.min(r.gapMs, cap)));
      row.append('rect').attr('class', `qr-bar${over ? ' qr-overflow' : ''}`).attr('x', 0).attr('y', y0 + 6).attr('width', w).attr('height', ROW - 12)
        .attr('rx', 3).attr('fill', colors.get(r.constructorRef) ?? 'var(--muted)');
      if (over) row.append('path').attr('class', 'qr-break').attr('d', `M${w - 6},${y0 + 4} l4,${ROW - 8}`);
      const label = row.append('text').attr('class', 'bar-label').attr('x', w + 6).attr('y', mid).text(formatGap(r.gapMs));
      // A time from a later session than the position implies (deleted time, exclusion): say which session.
      if (r.tag != null) label.append('tspan').attr('class', 'qr-tag').attr('dx', 6).text(sessionName(r.tag));
    }
    row.append('text').attr('class', `qr-gained${r.gained != null && r.gained > 0 ? ' up' : r.gained != null && r.gained < 0 ? ' down' : ''}`)
      .attr('x', innerW + margin.right - 6).attr('y', mid).attr('text-anchor', 'end').text(formatGained(r, hasResult));

    row.on('mousemove', (e) => {
      const [px, py] = d3.pointer(e, el);
      const times = r.times.map((t, k) => (t == null ? '' : `<tr><td>Q${k + 1}</td><td>${lapTime(t)}</td></tr>`)).join('');
      const finish = !hasResult ? 'No result yet' : r.status === null ? 'No result' : r.finish != null ? `Finished P${r.finish}` : r.status;
      tooltip.html(`<b>${r.name}</b> · ${r.team}<table>${times}</table>${finish}`).style('opacity', 1)
        .style('left', `${Math.min(px + 12, width - 180)}px`).style('top', `${py + 12}px`);
    }).on('mouseleave', () => tooltip.style('opacity', 0));

    if (r.position != null && cutAfter.has(r.position) && i < race.rows.length - 1) {
      const out = race.cuts.indexOf(r.position) === 0 ? 'out in Q2' : 'out in Q1';
      const cy = y0 + ROW + CUT / 2;
      const cut = g.append('g').attr('class', 'qr-cut');
      cut.append('line').attr('x1', -margin.left + 8).attr('x2', innerW + margin.right - 8).attr('y1', cy).attr('y2', cy);
      cut.append('text').attr('x', innerW + margin.right - 8).attr('y', cy - 3).attr('text-anchor', 'end').text(out);
    }
  });
}
