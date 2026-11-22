/**
 * Downloads the latest version of a Kaggle F1 dataset and replaces the CSVs in ./csv with it.
 *   npm run fetch:kaggle                          (jtrotman/formula-1-race-data)
 *   npm run fetch:kaggle -- binayas/f1-dataset    (any other Ergast-style dataset)
 * Only the known Ergast tables are written; csv/stationary_stops.csv (`npm run fetch:stops`) is left alone.
 *
 * Credentials: KAGGLE_API_TOKEN or ~/.kaggle/access_token, else KAGGLE_USERNAME + KAGGLE_KEY or
 * ~/.kaggle/kaggle.json (kaggle.com > Settings > API). Without them the script tries anonymously.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { kaggleAuthHeader, pickCsvs, TABLES, unzip } from '../src/lib/kaggle';

const DATASET = process.argv[2] ?? 'jtrotman/formula-1-race-data';
if (!/^[\w.-]+\/[\w.-]+$/.test(DATASET)) throw new Error(`fetch-kaggle: expected owner/dataset, got "${DATASET}"`);
const URL = `https://www.kaggle.com/api/v1/datasets/download/${DATASET}`;
const DIR = 'csv';

const auth = kaggleAuthHeader();
if (!auth) console.warn('fetch-kaggle: no Kaggle credentials found, trying without (see the comment at the top of this script)');

console.log(`fetch-kaggle: downloading ${DATASET}`);
const res = await fetch(URL, { headers: auth ? { Authorization: auth } : {} });
if (!res.ok) {
  const hint = res.status === 401 || res.status === 403 ? ' (check your Kaggle credentials)' : '';
  throw new Error(`fetch-kaggle: ${res.status} ${res.statusText} from ${URL}${hint}`);
}
const { csvs, skipped } = pickCsvs(unzip(Buffer.from(await res.arrayBuffer())));
if (csvs.size === 0) throw new Error(`fetch-kaggle: none of the expected tables are in the download${skipped.length ? ` (found: ${skipped.join(', ')})` : ''}`);

mkdirSync(DIR, { recursive: true });
for (const [name, data] of csvs) {
  const verb = existsSync(join(DIR, name)) ? 'updated' : 'added  ';
  writeFileSync(join(DIR, name), data);
  console.log(`${verb} ${name} (${(data.length / 1024).toFixed(0)} KB)`);
}
if (skipped.length) console.warn(`fetch-kaggle: skipped (not a table the site reads): ${skipped.join(', ')}`);
const missing = TABLES.filter((t) => !csvs.has(t));
if (missing.length) console.warn(`fetch-kaggle: not in the download, kept as is: ${missing.join(', ')}`);
console.log(`fetch-kaggle: ${csvs.size} CSVs written to ${DIR}/. Run \`npm run data\` to rebuild the site data.`);
