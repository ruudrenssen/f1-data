import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { csvParse } from 'd3-dsv';

export type Row = Record<string, string | null>;

/** Loads `<dir>/<name>.csv`; the dataset's `\N` marker becomes null. */
export function loadTable(name: string, dir = 'csv'): Row[] {
  const text = readFileSync(join(dir, `${name}.csv`), 'utf8');
  return [...csvParse(text, (d) => {
    const row: Row = {};
    for (const [k, v] of Object.entries(d)) row[k] = v === '\\N' ? null : (v ?? null);
    return row;
  })];
}

export function num(v: string | null | undefined): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
