import * as d3 from 'd3';
import type { RaceFile } from '../lib/types';
import { assignTeamColors } from '../lib/teamColors';
import { formatGain, placesGained, positionSeries, type PositionPoint } from '../lib/positions';
import { secondDrivers } from './lapTimes';

// Wide left margin: start labels (driver codes) sit left of the P1..Pn tick labels.
const margin = { top: 28, right: 48, bottom: 36, left: 84 };

/**
 * Running position of every starter per lap, from the grid (lap 0). Selected drivers in team colour,
 * the rest thin grey; clicking a grey line calls `onPick` with that driver.
 */
export function renderPositions(el: HTMLElement, race: RaceFile, driverIds: number[], onPick: (driverId: number) => void): void {
  el.replaceChildren();
  const width = Math.max(320, el.clientWidth);
  const height = Math.min(620, Math.max(360, width * 0.6));
  const innerW = width - margin.left - margin.right;
  const innerH = height - margin.top - margin.bottom;

  const { places: nPlaces, hasGrid, series } = positionSeries(race);
  const isSel = new Set(driverIds);
  const byId = new Map(race.drivers.map((d) => [d.driverId, d]));
  const selected = driverIds.filter((id) => series.has(id)).map((id) => byId.get(id)!);
  const field = [...series.keys()].filter((id) => !isSel.has(id)).map((id) => byId.get(id)!);
  const dashed = secondDrivers(race.drivers);
  const colors = assignTeamColors(race.drivers.map((d) => d.constructorRef));
  const maxLap = d3.max([...series.values()].flat(), (p) => p.lap) || 1;

  const firstLap = hasGrid ? 0 : 1;
  const x = d3.scaleLinear().domain([firstLap, Math.max(firstLap + 1, maxLap)]).range([0, innerW]);
  const y = d3.scaleLinear().domain([1, Math.max(2, nPlaces)]).range([0, innerH]);

  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${width} ${height}`).attr('width', width).attr('height', height)
    .attr('role', 'img').attr('aria-label', `Positions per lap, ${race.race.year} ${race.race.name}`);
  const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  const bands = g.append('g');
  for (const r of race.neutralised) {
    const x0 = x(Math.max(firstLap, r.from - 0.5));
    const x1 = x(Math.min(maxLap, r.to + 0.5));
    bands.append('rect').attr('class', 'neutralised').attr('x', x0).attr('y', 0).attr('width', Math.max(2, x1 - x0)).attr('height', innerH);
    bands.append('text').attr('class', 'band-label').attr('x', (x0 + x1) / 2).attr('y', innerH - 6).attr('text-anchor', 'middle').text('SC / VSC');
  }

  const places = d3.range(1, nPlaces + 1);
  const dense = innerH / Math.max(1, nPlaces) < 14;
  g.append('g').attr('class', 'x-axis').attr('transform', `translate(0,${innerH})`)
    .call(d3.axisBottom(x).ticks(Math.min(maxLap, Math.floor(innerW / 50))).tickFormat((v) => (+v === 0 ? 'Grid' : d3.format('d')(+v))).tickSizeOuter(0));
  g.append('g').attr('class', 'y-axis')
    .call(d3.axisLeft(y).tickValues(dense ? places.filter((p) => p === 1 || (p % 5 === 0 && nPlaces - p >= 2) || p === nPlaces) : places).tickFormat((v) => `P${v}`).tickSize(-innerW))
    .call((a) => a.select('.domain').remove());
  g.append('text').attr('class', 'axis-title').attr('x', 0).attr('y', -12).text('Position');
  if (!hasGrid) g.append('text').attr('class', 'axis-title no-grid').attr('x', innerW).attr('y', -12).attr('text-anchor', 'end').text('No starting grid in the data for this race: lines start at lap 1');
  g.append('text').attr('class', 'axis-title').attr('x', innerW).attr('y', innerH + 30).attr('text-anchor', 'end').text('Lap');

  const tooltip = d3.select(el).append('div').attr('class', 'tooltip').style('opacity', 0);
  const showTip = (event: MouseEvent, html: string) => {
    const [px, py] = d3.pointer(event, el);
    tooltip.html(html).style('opacity', 1).style('left', `${Math.min(px + 12, width - 180)}px`).style('top', `${py + 12}px`);
  };
  const hideTip = () => tooltip.style('opacity', 0);

  const line = d3.line<PositionPoint>().x((p) => x(p.lap)).y((p) => y(p.position));
  const rule = g.append('line').attr('class', 'crosshair').attr('y1', 0).attr('y2', innerH).style('opacity', 0);
  const onMove = (e: MouseEvent, hoverId?: number) => {
    const lap = Math.max(firstLap, Math.min(maxLap, Math.round(x.invert(d3.pointer(e, g.node())[0]))));
    rule.attr('x1', x(lap)).attr('x2', x(lap)).style('opacity', 1);
    const ids = hoverId != null && !isSel.has(hoverId) ? [...selected.map((d) => d.driverId), hoverId] : selected.map((d) => d.driverId);
    const rows = ids.map((id) => {
      const s = series.get(id)!;
      const at = s.find((p) => p.lap === lap);
      const gain = hasGrid ? placesGained(s, lap) : null;
      return at ? { pos: at.position, html: `<tr><td>${byId.get(id)!.code}</td><td>P${at.position}</td><td>${gain == null ? '' : `(${formatGain(gain)})`}</td></tr>` } : null;
    }).filter((r) => r != null).sort((a, b) => a.pos - b.pos).map((r) => r.html).join('');
    showTip(e, `<b>${lap === 0 ? 'Grid' : `Lap ${lap}`}</b><table>${rows}</table>`);
  };
  const onLeave = () => { rule.style('opacity', 0); hideTip(); };
  g.insert('rect', ':first-child').attr('width', innerW).attr('height', innerH).attr('fill', 'transparent')
    .on('mousemove', (e) => onMove(e)).on('mouseleave', onLeave);

  // The rest of the field: thin grey, clickable to highlight.
  const fieldLayer = g.append('g');
  for (const d of field) {
    const pts = series.get(d.driverId)!;
    const grp = fieldLayer.append('g').attr('class', 'field-driver');
    grp.append('path').attr('class', 'field-line').datum(pts).attr('d', line).attr('fill', 'none');
    grp.append('path').attr('class', 'field-hit').datum(pts).attr('d', line).attr('fill', 'none')
      .on('mousemove', (e) => { grp.classed('hover', true); onMove(e, d.driverId); })
      .on('mouseleave', () => { grp.classed('hover', false); onLeave(); })
      .on('click', () => onPick(d.driverId))
      .append('title').text(`${d.code}: click to highlight`);
    const last = pts.at(-1)!;
    grp.append('text').attr('class', 'field-label').attr('x', x(last.lap) + 6).attr('y', y(last.position) + 4).text(d.code);
  }

  const layer = g.append('g');
  for (const d of selected) {
    const pts = series.get(d.driverId)!;
    const color = colors.get(d.constructorRef)!;
    layer.append('path').attr('class', 'driver-line').datum(pts).attr('d', line)
      .attr('fill', 'none').attr('stroke', color).attr('stroke-width', 2.5)
      .attr('stroke-dasharray', dashed.has(d.driverId) ? '6 4' : null);
    const first = pts[0];
    const last = pts.at(-1)!;
    layer.append('text').attr('class', 'start-label').attr('data-position', first.position)
      .attr('x', -40).attr('y', y(first.position) + 4).attr('text-anchor', 'end').attr('fill', color).text(d.code);
    layer.append('text').attr('class', 'end-label').attr('data-position', last.position)
      .attr('x', x(last.lap) + 6).attr('y', y(last.position) + 4).text(d.code);

    const at = new Map(pts.map((p) => [p.lap, p]));
    for (const p of race.pits.filter((p) => p.driverId === d.driverId)) {
      const pt = at.get(p.lap);
      if (!pt) continue;
      layer.append('circle').attr('class', 'pit-marker marker-dot').attr('r', 4.5).attr('fill', color)
        .attr('cx', x(p.lap)).attr('cy', y(pt.position))
        .on('mousemove', (e) => showTip(e, `<b>${d.code}</b> pit stop, lap ${p.lap}<br>P${pt.position} at the end of that lap`)).on('mouseleave', hideTip);
    }
    const ret = race.retirements.find((r) => r.driverId === d.driverId);
    if (ret) {
      const pt = at.get(ret.lap) ?? last;
      const m = layer.append('g').attr('class', 'retire-marker').attr('transform', `translate(${x(pt.lap)},${y(pt.position)})`);
      if (pt.lap === 0) m.append('circle').attr('class', 'marker-dot').attr('r', 4.5).attr('fill', color);
      m.append('path').attr('d', 'M-5,-5L5,5M-5,5L5,-5').attr('stroke', color).attr('stroke-width', 2.5);
      m.on('mousemove', (e) => showTip(e, `<b>${d.code}</b> retired ${ret.lap === 0 ? 'on lap 1' : `on lap ${ret.lap}`}<br>${ret.status}`)).on('mouseleave', hideTip);
    }
  }
}
