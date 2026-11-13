import * as d3 from 'd3';
import { LINK_R, MIN_SHARED, SOLID_N } from '../lib/circuitSimilarity';
import { rankPartners } from '../lib/circuitPartners';
import type { PeriodData } from '../lib/types';

type Node = d3.SimulationNodeDatum & { i: number; ref: string; name: string };
type Link = d3.SimulationLinkDatum<Node> & { r: number; n: number };

const PAD = 70;

/** Escape for tooltip HTML. */
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export function linkTooltip(a: string, b: string, r: number, n: number): string {
  return `<b>${esc(a)} – ${esc(b)}</b><br>r = ${r.toFixed(2)}<br>${n} shared team-seasons`;
}

/**
 * Circuits as nodes, a line between two circuits when r ≥ LINK_R (dashed when few shared team-seasons).
 * The layout is deterministic: nodes start on a circle in cluster order and the simulation runs a fixed
 * number of ticks before anything is drawn.
 */
export function renderCircuitNetwork(el: HTMLElement, p: PeriodData, selected: number | null, onSelect: (index: number | null) => void): void {
  el.replaceChildren();
  const width = Math.max(320, el.clientWidth - 16);
  const height = Math.round(Math.min(640, Math.max(420, width * 0.75)));

  const nodes: Node[] = p.circuits.map((c, i) => ({ i, ref: c.ref, name: c.name }));
  p.order.forEach((i, k) => {
    const a = (2 * Math.PI * k) / p.order.length;
    nodes[i].x = width / 2 + Math.cos(a) * width * 0.3;
    nodes[i].y = height / 2 + Math.sin(a) * height * 0.3;
  });
  const links: Link[] = [];
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const r = p.r[i][j];
      if (r !== null && r >= LINK_R && p.n[i][j] >= MIN_SHARED) links.push({ source: i, target: j, r, n: p.n[i][j] });
    }
  }

  const sim = d3.forceSimulation(nodes)
    .force('link', d3.forceLink<Node, Link>(links).distance(70).strength((l) => l.r))
    .force('charge', d3.forceManyBody().strength(-170))
    .force('x', d3.forceX(width / 2).strength(0.06))
    .force('y', d3.forceY(height / 2).strength(0.09))
    .force('collide', d3.forceCollide(18))
    .stop();
  for (let k = 0; k < 300; k++) sim.tick();
  // Fit the layout into the box.
  const xs = d3.extent(nodes, (n) => n.x!) as [number, number], ys = d3.extent(nodes, (n) => n.y!) as [number, number];
  const fx = d3.scaleLinear().domain(xs).range([PAD / 2, width - PAD * 1.6]);
  const fy = d3.scaleLinear().domain(ys).range([24, height - 24]);
  for (const n of nodes) { n.x = Math.round(fx(n.x!) * 10) / 10; n.y = Math.round(fy(n.y!) * 10) / 10; }

  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${width} ${height}`).attr('width', width).attr('height', height)
    .attr('role', 'img').attr('aria-label', 'Network of circuits that rank the teams in a similar order');
  svg.on('click', (e) => { if (e.target === svg.node()) onSelect(null); });
  const tooltip = d3.select(el).append('div').attr('class', 'tooltip').style('opacity', 0);

  const linked = (l: Link) => selected !== null && ((l.source as Node).i === selected || (l.target as Node).i === selected);
  // Neighbours: linked circuits plus the "most alike" list, so a circuit without strong links still points somewhere.
  const neighbours = new Set<number>(selected === null ? [] : [
    ...links.filter(linked).flatMap((l) => [(l.source as Node).i, (l.target as Node).i]),
    ...rankPartners(p, selected).similar.map((x) => x.index),
  ]);
  const state = (i: number) => (selected === null ? '' : i === selected ? 'selected' : neighbours.has(i) ? 'neighbour' : 'dimmed');

  const lg = svg.append('g');
  for (const l of links) {
    const s = l.source as Node, t = l.target as Node;
    const cls = ['circuit-link', l.n < SOLID_N ? 'tentative' : '', selected === null ? '' : linked(l) ? 'selected' : 'dimmed'].join(' ').trim();
    lg.append('line').attr('class', cls).attr('x1', s.x!).attr('y1', s.y!).attr('x2', t.x!).attr('y2', t.y!)
      .attr('stroke-width', 1.5 + (l.r - LINK_R) * 14);
    lg.append('line').attr('class', 'link-hit').attr('x1', s.x!).attr('y1', s.y!).attr('x2', t.x!).attr('y2', t.y!)
      .on('mousemove', (e) => {
        const [px, py] = d3.pointer(e, el);
        tooltip.html(linkTooltip(s.name, t.name, l.r, l.n)).style('opacity', 1)
          .style('left', `${Math.min(px + 12, width - 200)}px`).style('top', `${py + 12}px`);
      })
      .on('mouseleave', () => tooltip.style('opacity', 0));
  }

  for (const n of nodes) {
    const g = svg.append('g').attr('class', `circuit ${state(n.i)}`.trim()).style('cursor', 'pointer')
      .on('click', () => onSelect(n.i === selected ? null : n.i));
    g.append('circle').attr('class', 'circuit-node').attr('data-ref', n.ref).attr('cx', n.x!).attr('cy', n.y!).attr('r', 6);
    g.append('text').attr('class', 'circuit-label').attr('x', n.x! + 10).attr('y', n.y! + 4).text(n.name);
  }
}
