// Client-safe constants for the circuit similarity page (no Node imports here).

/** Last season included in any period (2026 runs under new rules and is left out for now). */
export const LAST_SEASON = 2025;
/** A team value more than this far from the field (as a ratio) is dropped. */
export const MAX_OFF = 0.05;
/** Fewer shared team-seasons than this → no correlation. */
export const MIN_SHARED = 15;
/** A circuit needs this many races with lap data in a period. */
export const MIN_RACES = 3;
/** Network: draw a link at or above this r. */
export const LINK_R = 0.25;
/** Network: links with fewer shared team-seasons are drawn dashed. */
export const SOLID_N = 60;
