import type { Measure, RankRow } from '../lib/gridView';

export const pct = (x: number) => `${Math.round(x * 100)}%`;

/** Tooltip copy for one ranking row. */
export function rankDetail(r: RankRow, m: Measure): string {
  const what = m === 'win' ? 'Pole won' : 'Pole finished on the podium in';
  return `${what} ${r.k} of ${r.n} races (${pct(r.pct)}), likely range ${Math.round(r.lo * 100)}–${pct(r.hi)}`;
}

/**
 * Circuit ranking: one button row per circuit with its 80% range bar and a dot at the measured share,
 * on a shared 0–100% track. A dashed line marks the period average. Stand-outs get full colour.
 */
export function drawGridRanking(
  el: HTMLElement,
  rows: RankRow[],
  avg: number,
  opts: { measure: Measure; selected: string | null; onSelect: (ref: string) => void },
): void {
  const list = document.createElement('div');
  list.className = 'grid-list';
  const head = document.createElement('div');
  head.className = 'grid-head';
  const avgLabel = document.createElement('span');
  avgLabel.className = 'grid-avg-label';
  avgLabel.style.left = `${avg * 100}%`;
  avgLabel.textContent = `average ${pct(avg)}`;
  const headTrack = document.createElement('span');
  headTrack.className = 'grid-head-track';
  headTrack.append(avgLabel);
  head.append(Object.assign(document.createElement('span'), { className: 'grid-head-name', textContent: opts.measure === 'win' ? 'How often pole wins' : 'How often pole makes the podium' }), headTrack);
  list.append(head);

  for (const r of rows) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `grid-row${r.standout ? ` standout-${r.standout}` : ''}`;
    b.dataset.ref = r.ref;
    b.setAttribute('aria-pressed', String(r.ref === opts.selected));
    const detail = rankDetail(r, opts.measure);
    b.setAttribute('aria-label', `${r.name}, ${r.races} races. ${detail}`);
    const name = document.createElement('span');
    name.className = 'grid-name';
    name.append(r.name, Object.assign(document.createElement('span'), { className: 'grid-n', textContent: ` (${r.races})` }));
    const track = document.createElement('span');
    track.className = 'grid-track';
    const range = document.createElement('span');
    range.className = 'grid-range';
    range.style.left = `${r.lo * 100}%`;
    range.style.width = `${Math.max(0.5, (r.hi - r.lo) * 100)}%`;
    const dot = document.createElement('span');
    dot.className = 'grid-dot';
    dot.style.left = `${r.pct * 100}%`;
    const line = document.createElement('span');
    line.className = 'grid-avg';
    line.style.left = `${avg * 100}%`;
    track.append(line, range, dot);
    const tip = document.createElement('span');
    tip.className = 'grid-detail';
    tip.textContent = detail;
    b.append(name, track, tip);
    b.addEventListener('click', () => opts.onSelect(r.ref));
    list.append(b);
  }
  el.replaceChildren(list);
}
