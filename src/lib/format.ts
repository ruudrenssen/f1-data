/** 92456 → "1:32.456" */
export function lapTime(ms: number): string {
  const m = Math.floor(ms / 60000);
  const s = (ms - m * 60000) / 1000;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

/** 12400 → "+12s", -3200 → "−3s", 65000 → "+1:05" (whole seconds). */
export function gapTime(ms: number): string {
  const s = Math.round(Math.abs(ms) / 1000);
  if (s === 0) return '0s';
  const sign = ms < 0 ? '−' : '+';
  return s < 60 ? `${sign}${s}s` : `${sign}${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** -420 → "−0.42 s", 60 → "+0.06 s"; rounds to 0.01 s, so tiny values read "0.00 s". */
export function formatSeconds(ms: number): string {
  const r = Math.round(ms / 10);
  return r === 0 ? '0.00 s' : `${r > 0 ? '+' : '−'}${(Math.abs(r) / 100).toFixed(2)} s`;
}

/** 0.31 → "31%"; below 1% "<1%", above 99% ">99%". */
export function formatChance(p: number): string {
  return p < 0.01 ? '<1%' : p > 0.99 ? '>99%' : `${Math.round(p * 100)}%`;
}

/** "1:26.572" → 86572 ms; missing → null. */
export function parseQualiTime(s: string | null): number | null {
  const m = s?.match(/^(\d+):(\d+(?:\.\d+)?)$/);
  return m ? Math.round((Number(m[1]) * 60 + Number(m[2])) * 1000) : null;
}
