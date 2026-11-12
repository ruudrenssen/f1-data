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
