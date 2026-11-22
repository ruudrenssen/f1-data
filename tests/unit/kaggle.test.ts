import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { kaggleAuthHeader, pickCsvs, unzip } from '../../src/lib/kaggle';

/** Builds a zip with Python's zipfile (deflated and stored entries, one in a subfolder). */
function makeZip(): Buffer {
  const py = `import zipfile,io,sys
b=io.BytesIO()
with zipfile.ZipFile(b,'w') as z:
  z.writestr('races.csv','raceId,year\\n1,2026\\n'*50, compress_type=zipfile.ZIP_DEFLATED)
  z.writestr('data/status.csv','statusId,status\\n1,Finished\\n', compress_type=zipfile.ZIP_STORED)
  z.writestr('stationary_stops.csv','x\\n')
  z.writestr('extra.csv','y\\n')
  z.writestr('readme.txt','hi')
  z.comment=b'a comment'
sys.stdout.buffer.write(b.getvalue())`;
  return execFileSync('python3', ['-c', py]);
}

describe('unzip + pickCsvs', () => {
  it('reads stored and deflated entries and keeps only known tables', () => {
    const files = unzip(makeZip());
    expect(files.get('races.csv')!.toString()).toBe('raceId,year\n1,2026\n'.repeat(50));
    const { csvs, skipped } = pickCsvs(files);
    expect([...csvs.keys()].sort()).toEqual(['races.csv', 'status.csv']);
    expect(csvs.get('status.csv')!.toString()).toBe('statusId,status\n1,Finished\n');
    expect(skipped.sort()).toEqual(['extra.csv', 'stationary_stops.csv']);
  });
  it('rejects something that is not a zip', () => {
    expect(() => unzip(Buffer.from('<html>not found</html>'.repeat(5)))).toThrow('not a zip');
  });
});

describe('kaggleAuthHeader', () => {
  const emptyHome = () => mkdtempSync(join(tmpdir(), 'kg-'));
  it('prefers an API token', () => {
    expect(kaggleAuthHeader({ KAGGLE_API_TOKEN: 'tok', KAGGLE_USERNAME: 'u', KAGGLE_KEY: 'k' }, emptyHome())).toBe('Bearer tok');
  });
  it('uses username + key from env', () => {
    expect(kaggleAuthHeader({ KAGGLE_USERNAME: 'u', KAGGLE_KEY: 'k' }, emptyHome())).toBe(`Basic ${Buffer.from('u:k').toString('base64')}`);
  });
  it('reads ~/.kaggle/kaggle.json', () => {
    const home = emptyHome();
    mkdirSync(join(home, '.kaggle'));
    writeFileSync(join(home, '.kaggle', 'kaggle.json'), JSON.stringify({ username: 'a', key: 'b' }));
    expect(kaggleAuthHeader({}, home)).toBe(`Basic ${Buffer.from('a:b').toString('base64')}`);
  });
  it('returns null without credentials', () => {
    expect(kaggleAuthHeader({}, emptyHome())).toBeNull();
  });
});
