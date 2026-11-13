import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

/** Local modules reachable from a file through value (non-type) imports. */
function reachable(file: string, seen = new Set<string>()): Set<string> {
  if (seen.has(file)) return seen;
  seen.add(file);
  const src = readFileSync(file, 'utf8');
  for (const m of src.matchAll(/^\s*import\s+(?!type\b)[^'"]*['"](\.[^'"]+)['"]/gm)) {
    const base = resolve(dirname(file), m[1]);
    const target = [base, `${base}.ts`, join(base, 'index.ts')].find((p) => existsSync(p) && p.endsWith('.ts'));
    if (target) reachable(target, seen);
  }
  return seen;
}

describe('browser code', () => {
  const charts = readdirSync('src/charts').filter((f) => f.endsWith('.ts')).map((f) => resolve('src/charts', f));
  it.each(charts)('%s does not pull in the Node-only CSV loader', (file) => {
    expect([...reachable(file)].some((p) => p.endsWith('src/lib/csv.ts'))).toBe(false);
  });
});
