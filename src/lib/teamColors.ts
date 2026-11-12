/**
 * Team colours keyed by Ergast constructorRef.
 *
 * Rudy asked for formula1.com's colours, but on 2026-11-12 the site couldn't be fetched as raw
 * HTML from the build environment. These are F1's published broadcast/live-timing colours as
 * known up to 2025; McLaren's #FF8000 matches the image fill formula1.com uses on its team page.
 * Audi and Cadillac (new for 2026) are best guesses. Check every value against formula1.com/en/teams.
 */
const COLORS: Record<string, string> = {
  mercedes: '#27F4D2',
  ferrari: '#E8002D',
  red_bull: '#3671C6',
  mclaren: '#FF8000',
  aston_martin: '#229971',
  alpine: '#0093CC',
  williams: '#64C4FF',
  rb: '#6692FF',
  haas: '#B6BABD',
  audi: '#F50537',
  cadillac: '#C8A45A',
};

/** Muted fallback colours for historic teams, handed out in order within a race or season. */
export const FALLBACK_PALETTE = [
  '#8E8E99', '#A07855', '#6E8B74', '#8A7AA8', '#B08A3E', '#5F8FA3',
  '#A3667A', '#7D8F4E', '#4F6D8F', '#C27C5A', '#5E9C8F', '#9C6BB0',
];

export function teamColor(constructorRef: string): string {
  if (COLORS[constructorRef]) return COLORS[constructorRef];
  let h = 0;
  for (const ch of constructorRef) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return FALLBACK_PALETTE[h % FALLBACK_PALETTE.length];
}

/**
 * Colours for a set of teams shown together (one race or one season): mapped teams keep their colour,
 * unmapped teams get distinct fallback colours in order of their ref, skipping any colour already used.
 */
export function assignTeamColors(constructorRefs: string[]): Map<string, string> {
  const refs = [...new Set(constructorRefs)];
  const out = new Map<string, string>();
  for (const r of refs) if (COLORS[r]) out.set(r, COLORS[r]);
  const used = new Set(out.values());
  const free = FALLBACK_PALETTE.filter((c) => !used.has(c));
  refs.filter((r) => !COLORS[r]).sort().forEach((r, i) => out.set(r, free.length ? free[i % free.length] : teamColor(r)));
  return out;
}
