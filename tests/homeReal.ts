import { buildChampionshipFiles } from '../src/lib/championship';
import { buildCircuitsFile } from '../src/lib/circuitSimilarity';
import { buildForecastFiles } from '../src/lib/forecast';
import { buildGoatsFile } from '../src/lib/goats';
import { buildGridFile } from '../src/lib/gridSlot';
import { buildQualifyingFiles } from '../src/lib/qualifying';
import { buildRaceFiles, buildSeasonFiles, loadTables } from '../src/lib/raceData';

/** Every build-data input, built once from the real CSVs (slow: share it across a test file). */
export function realInputs() {
  const tables = loadTables();
  const races = buildRaceFiles(tables);
  const seasons = buildSeasonFiles(races);
  const circuits = buildCircuitsFile(tables, races);
  return {
    races, seasons, circuits,
    championships: buildChampionshipFiles(tables),
    forecasts: buildForecastFiles(tables, races, seasons, circuits),
    goats: buildGoatsFile(tables),
    qualifying: buildQualifyingFiles(tables),
    grid: buildGridFile(tables),
  };
}
