import { describe, it, expect } from 'vitest';
import { progressRows, REFERENCE_LAP_MS } from '../../src/lib/progress';
import { assignTeamColors, teamColor, FALLBACK_PALETTE } from '../../src/lib/teamColors';
import type { TeamRatio } from '../../src/lib/types';

const t = (constructorId: number, ratio: number | null): TeamRatio => ({ constructorId, constructorRef: `t${constructorId}`, team: `Team ${constructorId}`, ratio });

describe('progressRows', () => {
  it('uses a 90 s reference lap', () => expect(REFERENCE_LAP_MS).toBe(90000));
  it('turns a 1% relative gain into 900 ms', () => {
    expect(progressRows([t(1, 1.0)], [t(1, 0.99)]).rows[0].gainMs).toBeCloseTo(900, 6);
  });
  it('gives 0 for every team when comparing a race with itself', () => {
    const r = [t(1, 0.99), t(2, 1.01)];
    expect(progressRows(r, r).rows.map((x) => x.gainMs)).toEqual([0, 0]);
  });
  it('sorts lowest gain first (biggest loss on top) with nulls last', () => {
    const { rows } = progressRows([t(1, 1), t(2, 1), t(3, null)], [t(1, 1.01), t(2, 0.98), t(3, 1)]);
    expect(rows.map((r) => r.constructorId)).toEqual([1, 2, 3]);
    expect(rows[2].gainMs).toBeNull();
  });
  it('lists teams that are only in one race as missing', () => {
    const { rows, missing } = progressRows([t(1, 1)], [t(1, 1), t(2, 1)]);
    expect(rows).toHaveLength(1);
    expect(missing).toEqual(['Team 2']);
  });
});

describe('teamColor', () => {
  it('knows current teams', () => expect(teamColor('mclaren')).toMatch(/^#[0-9A-F]{6}$/i));
  it('gives unknown teams a stable fallback colour', () => {
    expect(FALLBACK_PALETTE).toContain(teamColor('brawn'));
    expect(teamColor('brawn')).toBe(teamColor('brawn'));
  });
});

describe('assignTeamColors', () => {
  it('gives unmapped teams in the same set different colours', () => {
    const c = assignTeamColors(['force_india', 'toro_rosso', 'sauber']);
    expect(new Set([c.get('force_india'), c.get('toro_rosso'), c.get('sauber')]).size).toBe(3);
  });
  it('keeps mapped team colours', () => {
    expect(assignTeamColors(['mclaren', 'brawn']).get('mclaren')).toBe(teamColor('mclaren'));
  });
  it('does not reuse a mapped colour for an unmapped team', () => {
    const c = assignTeamColors(['mclaren', 'brawn']);
    expect(c.get('brawn')).not.toBe(c.get('mclaren'));
  });
});
