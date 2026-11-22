import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { deflateRawSync } from 'node:zlib';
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

/**
 * Builds a zip the way Kaggle's does: every central directory entry puts 0xffffffff in its sizes and
 * offset and keeps the real values in a zip64 extra field, with a zip64 end record and locator.
 */
function makeZip64(entries: [string, string][]): Buffer {
  const u16 = (v: number) => { const b = Buffer.alloc(2); b.writeUInt16LE(v); return b; };
  const u32 = (v: number) => { const b = Buffer.alloc(4); b.writeUInt32LE(v); return b; };
  const u64 = (v: number) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(v)); return b; };
  const parts: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const [name, text] of entries) {
    const data = Buffer.from(text);
    const comp = deflateRawSync(data);
    const nameBuf = Buffer.from(name);
    const localExtra = Buffer.concat([u16(1), u16(16), u64(data.length), u64(comp.length)]);
    const local = Buffer.concat([u32(0x04034b50), u16(45), u16(0), u16(8), u32(0), u32(0),
      u32(0xffffffff), u32(0xffffffff), u16(nameBuf.length), u16(localExtra.length), nameBuf, localExtra, comp]);
    const extra = Buffer.concat([u16(0x5455), u16(5), Buffer.alloc(5), // an unrelated extra field first
      u16(1), u16(24), u64(data.length), u64(comp.length), u64(offset)]);
    central.push(Buffer.concat([u32(0x02014b50), u16(45), u16(45), u16(0), u16(8), u32(0), u32(0),
      u32(0xffffffff), u32(0xffffffff), u16(nameBuf.length), u16(extra.length), u16(0), u16(0), u16(0),
      u32(0), u32(0xffffffff), nameBuf, extra]));
    parts.push(local);
    offset += local.length;
  }
  const cd = Buffer.concat(central);
  const z64 = Buffer.concat([u32(0x06064b50), u64(44), u16(45), u16(45), u32(0), u32(0),
    u64(entries.length), u64(entries.length), u64(cd.length), u64(offset)]);
  const locator = Buffer.concat([u32(0x07064b50), u32(0), u64(offset + cd.length), u32(1)]);
  const eocd = Buffer.concat([u32(0x06054b50), u16(0), u16(0), u16(0xffff), u16(0xffff),
    u32(0xffffffff), u32(0xffffffff), u16(0)]);
  return Buffer.concat([...parts, cd, z64, locator, eocd]);
}

describe('unzip + pickCsvs', () => {
  it('reads zip64 archives (as Kaggle serves them)', () => {
    const files = unzip(makeZip64([['circuits.csv', 'circuitId,name\n1,Monza\n'], ['races.csv', 'raceId\n1\n'.repeat(100)]]));
    expect(files.get('circuits.csv')!.toString()).toBe('circuitId,name\n1,Monza\n');
    expect(files.get('races.csv')!.toString()).toBe('raceId\n1\n'.repeat(100));
  });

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
