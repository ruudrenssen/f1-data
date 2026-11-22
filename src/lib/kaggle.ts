import { inflateRawSync } from 'node:zlib';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

/** CSVs we produce ourselves; a dataset download must never overwrite them. */
export const OWN_FILES = new Set(['stationary_stops.csv']);

/** Reads every file in a zip archive (stored or deflated entries; no zip64). Keys are paths inside the zip. */
export function unzip(buf: Buffer): Map<string, Buffer> {
  // End of central directory: signature 0x06054b50, searched backwards past an optional comment.
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 0xffff); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('not a zip file');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const files = new Map<string, Buffer>();
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('bad zip central directory');
    const method = buf.readUInt16LE(p + 10);
    const compSize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    p += 46 + nameLen + extraLen + commentLen;
    if (compSize === 0xffffffff || local === 0xffffffff) throw new Error(`zip64 entry not supported: ${name}`);
    if (name.endsWith('/')) continue;
    const dataStart = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(dataStart, dataStart + compSize);
    if (method === 0) files.set(name, Buffer.from(raw));
    else if (method === 8) files.set(name, inflateRawSync(raw));
    else throw new Error(`unsupported zip compression ${method}: ${name}`);
  }
  return files;
}

/** The Ergast-style tables the site reads from ./csv. Only these are taken from a download. */
export const TABLES = [
  'circuits', 'constructor_results', 'constructor_standings', 'constructors', 'driver_standings', 'drivers',
  'lap_times', 'pit_stops', 'qualifying', 'races', 'results', 'seasons', 'sprint_results', 'status',
].map((t) => `${t}.csv`);

/**
 * Picks the known tables from the archive by file name (any folder inside the zip). Other CSVs are
 * listed as skipped, so a dataset with extra or differently named files can't litter ./csv.
 */
export function pickCsvs(files: Map<string, Buffer>): { csvs: Map<string, Buffer>; skipped: string[] } {
  const csvs = new Map<string, Buffer>();
  const skipped: string[] = [];
  for (const [path, data] of files) {
    const base = path.split('/').pop()!;
    if (!base.toLowerCase().endsWith('.csv')) continue;
    if (TABLES.includes(base) && !OWN_FILES.has(base)) csvs.set(base, data);
    else skipped.push(path);
  }
  return { csvs, skipped };
}

/**
 * Kaggle credentials, in Kaggle's own order: an API token (KAGGLE_API_TOKEN or ~/.kaggle/access_token),
 * else a username + key (KAGGLE_USERNAME/KAGGLE_KEY or ~/.kaggle/kaggle.json). Null when none are set.
 */
export function kaggleAuthHeader(env: NodeJS.ProcessEnv = process.env, home = homedir()): string | null {
  const dir = env.KAGGLE_CONFIG_DIR ?? join(home, '.kaggle');
  const tokenFile = join(dir, 'access_token');
  const token = env.KAGGLE_API_TOKEN ?? (existsSync(tokenFile) ? readFileSync(tokenFile, 'utf8').trim() : '');
  if (token) return `Bearer ${token}`;
  let user = env.KAGGLE_USERNAME, key = env.KAGGLE_KEY;
  const jsonFile = join(dir, 'kaggle.json');
  if ((!user || !key) && existsSync(jsonFile)) {
    const j = JSON.parse(readFileSync(jsonFile, 'utf8')) as { username?: string; key?: string };
    user ??= j.username; key ??= j.key;
  }
  return user && key ? `Basic ${Buffer.from(`${user}:${key}`).toString('base64')}` : null;
}
