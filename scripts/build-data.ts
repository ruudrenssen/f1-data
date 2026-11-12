import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildIndex, buildRaceFiles, buildSeasonFiles, loadTables } from '../src/lib/raceData';

const out = 'public/data';
const t0 = Date.now();
const races = buildRaceFiles(loadTables());
const seasons = buildSeasonFiles(races);

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'races'), { recursive: true });
mkdirSync(join(out, 'seasons'), { recursive: true });
writeFileSync(join(out, 'index.json'), JSON.stringify(buildIndex(races)));
for (const r of races) writeFileSync(join(out, 'races', `${r.race.raceId}.json`), JSON.stringify(r));
for (const s of seasons) writeFileSync(join(out, 'seasons', `${s.year}.json`), JSON.stringify(s));

console.log(`build-data: ${races.length} races, ${seasons.length} seasons in ${Date.now() - t0} ms`);
