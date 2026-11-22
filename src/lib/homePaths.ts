/** Pure SVG path builders for the home page teasers. */
export type Box = { w: number; h: number; pad?: number };

const r1 = (n: number) => Math.round(n * 10) / 10;

/** y for value v: yMax at the top (pad), yMin at the bottom (h - pad); invert flips. */
export function scaleY(v: number, box: Box, yMin: number, yMax: number, invert = false): number {
  const pad = box.pad ?? 0;
  const t = yMax === yMin ? 0 : (v - yMin) / (yMax - yMin);
  const frac = invert ? t : 1 - t;
  return r1(pad + frac * (box.h - 2 * pad));
}

/** Polyline over the box width. With startAt, a point at x=0 is prepended and the values occupy x = (i+1)·w/n. */
export function linePath(values: number[], box: Box, yMin: number, yMax: number, opts: { invert?: boolean; startAt?: number } = {}): string {
  if (values.length === 0) return '';
  const pts: [number, number][] = [];
  const n = values.length;
  if (opts.startAt !== undefined) {
    pts.push([0, opts.startAt]);
    values.forEach((v, i) => pts.push([((i + 1) * box.w) / n, v]));
  } else {
    values.forEach((v, i) => pts.push([n === 1 ? 0 : (i * box.w) / (n - 1), v]));
  }
  return pts.map(([x, v], i) => `${i ? 'L' : 'M'}${r1(x)} ${scaleY(v, box, yMin, yMax, opts.invert)}`).join('');
}
