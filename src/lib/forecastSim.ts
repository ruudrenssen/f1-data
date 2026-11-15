export const SIMS = 10000;
/** Spread (ms on a 90 s lap) of each driver's own error on top of the team error. Tuned so the backtest is calibrated. */
export const DRIVER_SD_MS = 150;

export type SimDriver = { driverId: number; constructorId: number };
export type Chances = { win: number; podium: number; points: number };

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Drivers of teams missing from teamMs are left out of the result. */
export function simulate(drivers: SimDriver[], teamMs: Map<number, number>, errorPool: number[], dnfRate: number, seed: number, sims = SIMS, driverSdMs = DRIVER_SD_MS): Map<number, Chances> {
  const ds = drivers.filter((d) => teamMs.has(d.constructorId));
  const teams = [...new Set(ds.map((d) => d.constructorId))];
  const teamIdx = ds.map((d) => teams.indexOf(d.constructorId));
  const base = ds.map((d) => teamMs.get(d.constructorId)!);
  const rnd = mulberry32(seed);
  const normal = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
  const win = new Array(ds.length).fill(0);
  const podium = new Array(ds.length).fill(0);
  const points = new Array(ds.length).fill(0);
  const teamErr = new Array(teams.length).fill(0);
  const pace = new Array(ds.length).fill(0);
  for (let s = 0; s < sims; s++) {
    for (let t = 0; t < teams.length; t++) teamErr[t] = errorPool.length ? errorPool[Math.floor(rnd() * errorPool.length)] : 0;
    const finishers: number[] = [];
    for (let i = 0; i < ds.length; i++) {
      pace[i] = base[i] + teamErr[teamIdx[i]] + driverSdMs * normal();
      if (rnd() >= dnfRate) finishers.push(i);
    }
    finishers.sort((a, b) => pace[a] - pace[b]);
    finishers.forEach((i, pos) => {
      if (pos === 0) win[i]++;
      if (pos < 3) podium[i]++;
      if (pos < 10) points[i]++;
    });
  }
  return new Map(ds.map((d, i) => [d.driverId, { win: win[i] / sims, podium: podium[i] / sims, points: points[i] / sims }]));
}
