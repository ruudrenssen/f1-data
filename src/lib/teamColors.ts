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

/** Neutral fallback colours for historic teams. */
export const FALLBACK_PALETTE = ['#8E8E99', '#A07855', '#6E8B74', '#8A7AA8', '#B08A3E', '#5F8FA3', '#A3667A', '#7D8F4E'];

export function teamColor(constructorRef: string): string {
  if (COLORS[constructorRef]) return COLORS[constructorRef];
  let h = 0;
  for (const ch of constructorRef) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return FALLBACK_PALETTE[h % FALLBACK_PALETTE.length];
}
