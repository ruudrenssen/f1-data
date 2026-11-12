import type { TeamRatio } from './types';

export const REFERENCE_LAP_MS = 90000;

export type ProgressRow = { constructorId: number; team: string; constructorRef: string; gainMs: number | null };

/** Positive gainMs = gained pace relative to the field between `from` and `to`. */
export function progressRows(from: TeamRatio[], to: TeamRatio[]): { rows: ProgressRow[]; missing: string[] } {
  const fromById = new Map(from.map((t) => [t.constructorId, t]));
  const toIds = new Set(to.map((t) => t.constructorId));
  const rows: ProgressRow[] = [];
  const missing: string[] = [];
  for (const t of to) {
    const f = fromById.get(t.constructorId);
    if (!f) { missing.push(t.team); continue; }
    const gainMs = f.ratio == null || t.ratio == null ? null : (f.ratio - t.ratio) * REFERENCE_LAP_MS;
    rows.push({ constructorId: t.constructorId, team: t.team, constructorRef: t.constructorRef, gainMs });
  }
  for (const f of from) if (!toIds.has(f.constructorId)) missing.push(f.team);
  rows.sort((a, b) => (a.gainMs == null ? 1 : b.gainMs == null ? -1 : b.gainMs - a.gainMs));
  return { rows, missing };
}
