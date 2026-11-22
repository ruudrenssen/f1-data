import { describe, it, expect, beforeAll } from 'vitest';
import { buildGoatsFile } from '../../src/lib/goats';
import { loadTables } from '../../src/lib/raceData';
import type { GoatsFile } from '../../src/lib/types';

describe('per-season GOATS file', () => {
  let g: GoatsFile;
  beforeAll(() => { g = buildGoatsFile(loadTables()); });

  it('covers 1950 to 2026, titles up to 2025', () => {
    expect([g.firstYear, g.lastYear, g.lastCompleteSeason]).toEqual([1950, 2026, 2025]);
    expect(g.seasons.map((s) => s.year)).toEqual(Array.from({ length: 77 }, (_, i) => 1950 + i));
  });
  it('has no title flags in the unfinished 2026 season', () => {
    const s = g.seasons.find((x) => x.year === 2026)!;
    expect(s.drivers.some((d) => d[5] === 1)).toBe(false);
    expect(s.teams.some((t) => t[2] === 1)).toBe(false);
  });
  it('one driver champion per completed season', () => {
    for (const s of g.seasons.filter((x) => x.year <= 2025)) expect(s.drivers.filter((d) => d[5] === 1)).toHaveLength(1);
  });
  it('starts count distinct races', () => {
    const total = (ref: string) => { const i = g.drivers.findIndex((d) => d.ref === ref);
      return g.seasons.flatMap((s) => s.drivers.filter((d) => d[0] === i)).reduce((n, d) => n + d[1], 0); };
    expect(total('hamilton')).toBe(400);
    expect(total('moss')).toBe(65);
  });
});
