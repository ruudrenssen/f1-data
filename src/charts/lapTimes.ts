import * as d3 from 'd3';
import type { Driver, RaceFile } from '../lib/types';
import { assignTeamColors } from '../lib/teamColors';
import { median } from '../lib/stats';
import { lapTime } from '../lib/format';

/** y-axis is capped at this × the field median lap so slow laps don't flatten the chart. */
export const Y_CAP = 1.1;
/** Above this many drivers, marker labels only show on hover. */
export const MAX_ALWAYS_LABELLED = 4;

const margin = { top: 28, right: 56, bottom: 36, left: 64 };

export function renderLapTimes(el: HTMLElement, race: RaceFile, driverIds: number[]): void {
  el.replaceChildren();
  const width = Math.max(320, el.clientWidth);
  const height = Math.min(560, Math.max(320, width * 0.55));
  const innerW = width - margin.left - margin.right;
  const innerH = height - margin.top - margin.bottom;

  const selected = driverIds.map((id) => race.drivers.find((d) => d.driverId === id)!).filter(Boolean);
  const dashed = secondDrivers(race.drivers);
  const colors = assignTeamColors(race.drivers.map((d) => d.constructorRef));
  const allMs = Object.values(race.laps).flat().map((l) => l.ms);
  const cap = Y_CAP * (median(allMs) ?? 0);
  const selMs = selected.flatMap((d) => race.laps[d.driverId] ?? []).map((l) => l.ms);
  const yMin = Math.min(...selMs, cap) * 0.995;
  const maxLap = d3.max(Object.values(race.laps).flat(), (l) => l.lap) ?? 1;

  const x = d3.scaleLinear().domain([1, maxLap]).range([0, innerW]);
  const y = d3.scaleLinear().domain([yMin, cap]).range([innerH, 0]).nice();
  const yTop = y.domain()[1];
  const clampY = (ms: number) => y(Math.min(ms, yTop));

  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${width} ${height}`).attr('width', width).attr('height', height)
    .attr('role', 'img').attr('aria-label', `Lap times, ${race.race.year} ${race.race.name}`);
  const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  // Safety car / VSC / red flag bands behind everything.
  const bands = g.append('g');
  for (const r of race.neutralised) {
    const x0 = x(Math.max(1, r.from - 0.5));
    const x1 = x(Math.min(maxLap, r.to + 0.5));
    bands.append('rect').attr('class', 'neutralised').attr('x', x0).attr('y', 0).attr('width', Math.max(2, x1 - x0)).attr('height', innerH);
    bands.append('text').attr('class', 'band-label').attr('x', (x0 + x1) / 2).attr('y', innerH - 6).attr('text-anchor', 'middle').text('SC / VSC');
  }

  g.append('g').attr('class', 'x-axis').attr('transform', `translate(0,${innerH})`)
    .call(d3.axisBottom(x).ticks(Math.min(maxLap, Math.floor(innerW / 50))).tickFormat(d3.format('d')).tickSizeOuter(0));
  g.append('g').attr('class', 'y-axis')
    .call(d3.axisLeft(y).ticks(6).tickFormat((v) => lapTime(+v)).tickSize(-innerW))
    .call((a) => a.select('.domain').remove());
  g.append('text').attr('class', 'axis-title').attr('x', innerW).attr('y', innerH + 30).attr('text-anchor', 'end').text('Lap');

  const labelsOnHover = selected.length > MAX_ALWAYS_LABELLED;
  const tooltip = d3.select(el).append('div').attr('class', 'tooltip').style('opacity', 0);
  const showTip = (event: MouseEvent, html: string) => {
    const [px, py] = d3.pointer(event, el);
    tooltip.html(html).style('opacity', 1).style('left', `${Math.min(px + 12, width - 180)}px`).style('top', `${py + 12}px`);
  };
  const hideTip = () => tooltip.style('opacity', 0);

  const line = d3.line<{ lap: number; ms: number }>().x((l) => x(l.lap)).y((l) => clampY(l.ms));
  const layer = g.append('g');
  for (const d of selected) {
    const laps = race.laps[d.driverId] ?? [];
    const color = colors.get(d.constructorRef)!;
    layer.append('path').attr('class', 'driver-line').datum(laps).attr('d', line)
      .attr('fill', 'none').attr('stroke', color).attr('stroke-width', 2)
      .attr('stroke-dasharray', dashed.has(d.driverId) ? '6 4' : null);

    // Laps slower than the cap are pinned to the top edge.
    layer.selectAll(null).data(laps.filter((l) => l.ms > yTop)).join('text').attr('class', 'over-cap')
      .attr('x', (l) => x(l.lap)).attr('y', 4).attr('text-anchor', 'middle').attr('fill', color).text('▲')
      .on('mousemove', (e, l) => showTip(e, `<b>${d.code}</b> lap ${l.lap}<br>${lapTime(l.ms)}`)).on('mouseleave', hideTip);

    const last = laps.at(-1);
    if (last) layer.append('text').attr('class', 'end-label').attr('x', x(last.lap) + 6).attr('y', clampY(last.ms) + 4).text(d.code);

    const byLap = new Map(laps.map((l) => [l.lap, l]));
    for (const p of race.pits.filter((p) => p.driverId === d.driverId)) {
      const at = byLap.get(p.lap);
      if (!at) continue;
      const label = p.durationMs != null ? `${(p.durationMs / 1000).toFixed(1)}s` : 'pit';
      const m = layer.append('g').attr('class', 'pit-marker').attr('transform', `translate(${x(p.lap)},${clampY(at.ms)})`);
      m.append('circle').attr('r', 5).attr('fill', color).attr('class', 'marker-dot');
      m.append('text').attr('class', `marker-label${labelsOnHover ? ' hover-only' : ''}`).attr('x', 7).attr('y', -7).text(label);
      m.on('mousemove', (e) => showTip(e, `<b>${d.code}</b> pit stop, lap ${p.lap}<br>${label} in the pit lane`)).on('mouseleave', hideTip);
    }

    const ret = race.retirements.find((r) => r.driverId === d.driverId);
    const retLap = ret && (byLap.get(ret.lap) ?? last);
    if (ret && retLap) {
      const m = layer.append('g').attr('class', 'retire-marker').attr('transform', `translate(${x(retLap.lap)},${clampY(retLap.ms)})`);
      m.append('path').attr('d', 'M-5,-5L5,5M-5,5L5,-5').attr('stroke', color).attr('stroke-width', 2.5);
      m.append('text').attr('class', `retire-label marker-label${labelsOnHover ? ' hover-only' : ''}`).attr('x', 8).attr('y', 14).text(ret.status);
      m.on('mousemove', (e) => showTip(e, `<b>${d.code}</b> retired on lap ${retLap.lap}<br>${ret.status}`)).on('mouseleave', hideTip);
    }
  }

  // Crosshair + tooltip: nearest lap, every selected driver.
  const rule = g.append('line').attr('class', 'crosshair').attr('y1', 0).attr('y2', innerH).style('opacity', 0);
  g.insert('rect', ':first-child').attr('width', innerW).attr('height', innerH).attr('fill', 'transparent')
    .on('mousemove', (e) => {
      const lap = Math.round(x.invert(d3.pointer(e)[0]));
      rule.attr('x1', x(lap)).attr('x2', x(lap)).style('opacity', 1);
      const rows = selected.map((d) => {
        const l = race.laps[d.driverId]?.find((l) => l.lap === lap);
        return l ? `<tr><td>${d.code}</td><td>${lapTime(l.ms)}</td><td>P${l.position}</td></tr>` : '';
      }).join('');
      showTip(e, `<b>Lap ${lap}</b><table>${rows}</table>`);
    })
    .on('mouseleave', () => { rule.style('opacity', 0); hideTip(); });
}

/** The second driver of each team (in results order) gets a dashed line. */
function secondDrivers(drivers: Driver[]): Set<number> {
  const seen = new Set<number>();
  const out = new Set<number>();
  for (const d of drivers) {
    if (seen.has(d.constructorId)) out.add(d.driverId);
    seen.add(d.constructorId);
  }
  return out;
}
