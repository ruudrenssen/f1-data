import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildChampionshipFiles, buildChampionshipIndex } from '../src/lib/championship';
import { buildCircuitsFile } from '../src/lib/circuitSimilarity';
import { buildGoatsFile } from '../src/lib/goats';
import { buildForecastFiles, buildForecastIndex } from '../src/lib/forecast';
import { buildQualifyingFiles, buildQualifyingIndex } from '../src/lib/qualifying';
import { buildIndex, buildRaceFiles, buildSeasonFiles, loadTables } from '../src/lib/raceData';

const out = 'public/data';
const t0 = Date.now();
const tables = loadTables();
const races = buildRaceFiles(tables);
const circuits = buildCircuitsFile(tables, races);
const seasons = buildSeasonFiles(races);
const championships = buildChampionshipFiles(tables);
const forecasts = buildForecastFiles(tables, races, seasons, circuits);
const goats = buildGoatsFile(tables);
const qualifying = buildQualifyingFiles(tables);

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'races'), { recursive: true });
mkdirSync(join(out, 'seasons'), { recursive: true });
mkdirSync(join(out, 'championship'), { recursive: true });
mkdirSync(join(out, 'forecast'), { recursive: true });
mkdirSync(join(out, 'qualifying'), { recursive: true });
writeFileSync(join(out, 'index.json'), JSON.stringify(buildIndex(races)));
for (const r of races) writeFileSync(join(out, 'races', `${r.race.raceId}.json`), JSON.stringify(r));
for (const s of seasons) writeFileSync(join(out, 'seasons', `${s.year}.json`), JSON.stringify(s));
writeFileSync(join(out, 'circuits.json'), JSON.stringify(circuits));
writeFileSync(join(out, 'championship', 'index.json'), JSON.stringify(buildChampionshipIndex(championships)));
for (const c of championships) writeFileSync(join(out, 'championship', `${c.year}.json`), JSON.stringify(c));
writeFileSync(join(out, 'forecast', 'index.json'), JSON.stringify(buildForecastIndex(forecasts)));
for (const f of forecasts) writeFileSync(join(out, 'forecast', `${f.year}.json`), JSON.stringify(f));
writeFileSync(join(out, 'goats.json'), JSON.stringify(goats));
writeFileSync(join(out, 'qualifying', 'index.json'), JSON.stringify(buildQualifyingIndex(qualifying)));
for (const q of qualifying) writeFileSync(join(out, 'qualifying', `${q.year}.json`), JSON.stringify(q));

console.log(`build-data: ${races.length} races, ${seasons.length} seasons, ${championships.length} championships, ${forecasts.length} forecast seasons, ${qualifying.length} qualifying seasons, goats up to ${goats.lastCompleteSeason}, ${circuits.periods.map((p) => `${p.id}: ${p.circuits.length} circuits`).join(', ')} in ${Date.now() - t0} ms`);
