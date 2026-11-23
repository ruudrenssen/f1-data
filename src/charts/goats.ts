import type { GoatEntry } from '../lib/types';

/** Collapsed boards show ranks up to this, so everyone tied with tenth place stays visible. */
export const SHORT = 10;

/** One leaderboard as a ranked bar list. Bars are scaled to the board's top value. */
export function renderBoard(el: HTMLElement, entries: GoatEntry[], colors: Map<string, string>, opts: { unit: string; expanded: boolean; percent?: boolean }): void {
  const shown = opts.expanded ? entries : entries.filter((e) => e.rank <= SHORT);
  const top = entries[0]?.value ?? 1;
  const ol = document.createElement('ol');
  ol.className = 'goat-list';
  for (const e of shown) {
    const li = document.createElement('li');
    li.className = 'goat-row';
    li.tabIndex = 0;
    const rank = document.createElement('span');
    rank.className = 'goat-rank';
    rank.textContent = String(e.rank);
    const name = document.createElement('span');
    name.className = 'goat-name';
    name.textContent = e.name;
    const value = document.createElement('span');
    value.className = 'goat-value';
    value.textContent = opts.percent ? `${e.value.toFixed(1)}%` : String(e.value);
    const track = document.createElement('span');
    track.className = 'goat-track';
    const bar = document.createElement('span');
    bar.className = 'goat-bar';
    bar.style.width = `${(e.value / top) * 100}%`;
    bar.style.background = colors.get(e.constructorRef) ?? 'var(--muted)';
    track.append(bar);
    const detail = document.createElement('span');
    detail.className = 'goat-detail';
    const years = e.firstYear === e.lastYear ? String(e.firstYear) : `${e.firstYear}–${e.lastYear}`;
    const starts = `${e.starts.toLocaleString('en-GB')} ${opts.unit}`;
    detail.textContent = `${years} · ${e.wins != null ? `${e.wins} ${e.wins === 1 ? 'win' : 'wins'} from ${starts}` : starts}`;
    li.setAttribute('aria-label', `${e.rank}. ${e.name}, ${value.textContent}. ${detail.textContent}`);
    li.append(rank, name, value, track, detail);
    ol.append(li);
  }
  el.replaceChildren(ol);
}
