import { formatChance } from '../lib/format';
import type { ForecastDriver, ForecastRound } from '../lib/types';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function cell(p: number | undefined): string {
  if (p == null) return '<td class="num">–</td>';
  return `<td class="num"><span class="fc-pct">${formatChance(p)}</span><span class="fc-meter"><span style="width:${(p * 100).toFixed(1)}%"></span></span></td>`;
}

/** Win / podium / points chances per driver, most likely winner first; past GPs add the result. */
export function renderForecastChances(el: HTMLElement, round: ForecastRound, colors: Map<string, string>): void {
  const rank = (d: ForecastDriver) => (d.chances ? [d.chances.win, d.chances.podium, d.chances.points] : [-1, -1, -1]);
  const rows = [...round.drivers].sort((a, b) => {
    const [x, y] = [rank(a), rank(b)];
    return y[0] - x[0] || y[1] - x[1] || y[2] - x[2] || a.predicted - b.predicted;
  });
  const result = (d: ForecastDriver) => (d.actual == null ? '–' : d.retired ? 'DNF' : `P${d.actual}`);
  el.innerHTML = `<table class="fc-chances">
    <thead><tr><th>Driver</th><th class="num">Win</th><th class="num">Podium</th><th class="num">Points</th>${round.done ? '<th class="num">Result</th>' : ''}</tr></thead>
    <tbody>${rows.map((d) => `<tr>
      <td><span class="swatch" style="background:${colors.get(d.constructorRef) ?? 'var(--muted)'}"></span><b>${esc(d.code)}</b> <span class="muted">${esc(d.name)}</span></td>
      ${cell(d.chances?.win)}${cell(d.chances?.podium)}${cell(d.chances?.points)}
      ${round.done ? `<td class="num">${result(d)}</td>` : ''}</tr>`).join('')}</tbody></table>`;
}
